import { serviceCounts } from "./analytics";
import { readProjectPack } from "./review/project-record";
import { startChoices, TERMS_VERSION } from "../shared/terms";
import { authMode } from "./_core/sdk";
import { reviewRouter } from "./review/router";
import { calculateSubmission, submissionInputs } from "./review/integrity";
import { archivedPack } from "./review/archive";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import {
  publicProcedure,
  protectedProcedure,
  adminProcedure,
  router,
} from "./_core/trpc";
import {
  createDesign,
  linkSession,
  generateCertificateRef,
  getUserDesigns,
  getDesignById,
  countUserDesigns,
  getAllUsers,
  getAllDesigns,
  getDesignByIdAdmin,
  getAdminStats,
  createCpdRequest,
  getAllCpdRequests,
  updateCpdRequestStatus,
  updateCpdStripeSession,
  getCpdRequestById,
} from "./db";
import { PRELIMINARY } from "../shared/review";
import { getStripe, paymentsConfigured } from "./stripe";
import { publicOrigin } from "./_core/origin";
import { PRODUCT, CPD_PRODUCT, CERTIFICATE, formatPrice } from "./products";
import Stripe from "stripe";
import { z } from "zod";

export const appRouter = router({
  system: systemRouter,
  review: reviewRouter,
  auth: router({
    enabled: publicProcedure.query(() =>
      ["oidc", "manus"].includes(authMode())
    ),
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Design purchase & certificate
  design: router({
    /** Get product info (price, description) — public */
    product: publicProcedure.query(() => ({
      available: paymentsConfigured(),
      name: PRODUCT.name,
      description: PRODUCT.description,
      priceGBP: PRODUCT.priceGBP,
      priceFormatted: formatPrice(PRODUCT.priceGBP),
      certificate: CERTIFICATE,
    })),

    /** Create a Stripe checkout session for a design purchase */
    createCheckout: protectedProcedure
      .input(
        z.object({
          requestId: z.uuid(),
          termsVersion: z.literal(TERMS_VERSION),
          startChoice: z.enum(startChoices),
          projectName: z
            .string()
            .trim()
            .min(1, "Project name is required")
            .max(256),
          siteLocation: z.string().max(256).optional(),
          clientName: z.string().max(256).optional(),
          calculationInputs: submissionInputs,
          rigId: z.string().max(64).optional(),
          loadSource: z.string().trim().min(1).max(240),
          promotionCodeId: z.string().optional(), // Stripe promotion code ID (e.g. promo_xxx)
        })
      )
      .mutation(async ({ ctx, input }) => {
        const stripe = getStripe("checkout");
        const origin = publicOrigin();

        // Generate a unique certificate reference
        const certificateRef = generateCertificateRef(ctx.user.id, input);

        // Create the design record (pending payment)
        const designId = await createDesign({
          userId: ctx.user.id,
          certificateRef,
          amountPence: PRODUCT.priceGBP,
          projectName: input.projectName,
          siteLocation: input.siteLocation || undefined,
          clientName: input.clientName || undefined,
          calculationInputs: input.calculationInputs,
          loadSource: input.loadSource,
          termsVersion: input.termsVersion,
          startChoice: input.startChoice,
          ...calculateSubmission(input.calculationInputs, input.rigId),
        });

        // Create Stripe checkout session — card + PayPal
        const session = await stripe.checkout.sessions.create(
          {
            mode: "payment",
            line_items: [
              {
                price_data: {
                  currency: PRODUCT.currency,
                  product_data: {
                    name: PRODUCT.name,
                    description: `Engineering review — ${certificateRef}. Payment alone does not issue a pack.`,
                  },
                  unit_amount: PRODUCT.priceGBP,
                },
                quantity: 1,
              },
            ],
            client_reference_id: ctx.user.id.toString(),
            metadata: {
              user_id: ctx.user.id.toString(),
              design_id: designId.toString(),
              certificate_ref: certificateRef,
              purchase_type: "design",
            },
            customer_email: ctx.user.email || undefined,
            // If a validated promo code was provided, apply it; otherwise allow manual entry at checkout
            ...(input.promotionCodeId
              ? { discounts: [{ promotion_code: input.promotionCodeId }] }
              : { allow_promotion_codes: true }),
            success_url: `${origin}/payment-success?design_id=${designId}`,
            cancel_url: `${origin}/calculator?cancelled=true`,
          },
          { idempotencyKey: "review-" + certificateRef }
        );
        if (!session.url) throw new Error("Checkout link unavailable");
        await linkSession(designId, session.id);
        return {
          checkoutUrl: session.url,
          designId,
          certificateRef,
        };
      }),

    /** List all designs for the current user */
    list: protectedProcedure.query(async ({ ctx }) => {
      const designsList = await getUserDesigns(ctx.user.id);
      return designsList.map(d => ({
        id: d.id,
        certificateRef: d.certificateRef,
        projectName: d.projectName,
        siteLocation: d.siteLocation,
        clientName: d.clientName,
        paymentStatus: d.paymentStatus,
        reviewState: d.reviewState,
        sandbox: d.sandbox,
        certificateIssued: d.reviewState === "ISSUED" && d.certificateIssued,
        createdAt: d.createdAt,
      }));
    }),

    /** View the customer's original preliminary calculation */
    get: protectedProcedure
      .input(z.object({ designId: z.number() }))
      .query(async ({ ctx, input }) => {
        const design = await getDesignById(input.designId, ctx.user.id);
        if (!design) throw new Error("Design not found");
        if (design.paymentStatus !== "completed")
          throw new Error("Payment not completed");
        return {
          id: design.id,
          projectName: design.projectName,
          certificateRef: design.certificateRef,
          calculationInputs: design.calculationInputs,
          calculationResult: design.calculationResult,
          reviewState: design.reviewState,
          watermark: PRELIMINARY,
        };
      }),

    downloadPack: protectedProcedure
      .input(z.object({ designId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const row = await getDesignById(input.designId, ctx.user.id);
        if (
          !row ||
          row.reviewState !== "ISSUED" ||
          row.paymentStatus !== "completed"
        )
          throw new Error("No issued pack available");
        const archived = await archivedPack(row);
        return {
          filename: row.certificateRef + "-" + row.revision + ".pdf",
          base64: archived.bytes.toString("base64"),
          sha256: archived.sha256,
        };
      }),

    /** Count total paid designs for the current user */
    count: protectedProcedure.query(async ({ ctx }) => {
      const count = await countUserDesigns(ctx.user.id);
      return { count };
    }),
  }),

  // CPD presentation requests (now paid at £19.99)
  cpd: router({
    /** Get CPD product info — public */
    product: publicProcedure.query(() => ({
      available: paymentsConfigured(),
      name: CPD_PRODUCT.name,
      description: CPD_PRODUCT.description,
      priceGBP: CPD_PRODUCT.priceGBP,
      priceFormatted: formatPrice(CPD_PRODUCT.priceGBP),
    })),

    /** Submit a CPD request and create Stripe checkout session */
    submit: publicProcedure
      .input(
        z.object({
          contactName: z.string().min(1, "Name is required"),
          companyName: z.string().min(1, "Company name is required"),
          email: z.string().email("Valid email is required"),
          phone: z.string().optional(),
          jobTitle: z.string().optional(),
          preferredDate: z.string().optional(),
          attendees: z.string().optional(),
          format: z.enum(["online", "in-person", "either"]).default("either"),
          additionalNotes: z.string().optional(),
          promotionCodeId: z.string().optional(), // Stripe promotion code ID
        })
      )
      .mutation(async ({ ctx, input }) => {
        // Paused sales must not collect customer details or create pending bookings.
        const stripe = getStripe("checkout");
        const origin = publicOrigin();

        // Create the CPD request record (pending payment)
        const id = await createCpdRequest({
          contactName: input.contactName,
          companyName: input.companyName,
          email: input.email,
          phone: input.phone || null,
          jobTitle: input.jobTitle || null,
          preferredDate: input.preferredDate || null,
          attendees: input.attendees || null,
          format: input.format,
          additionalNotes: input.additionalNotes || null,
        });

        // Create Stripe checkout session for CPD — card + PayPal
        const session = await stripe.checkout.sessions.create({
          mode: "payment",
          line_items: [
            {
              price_data: {
                currency: CPD_PRODUCT.currency,
                product_data: { name: CPD_PRODUCT.name },
                unit_amount: CPD_PRODUCT.priceGBP,
              },
              quantity: 1,
            },
          ],
          customer_email: input.email,
          metadata: {
            cpd_request_id: id.toString(),
            purchase_type: "cpd",
          },
          // If a validated promo code was provided, apply it; otherwise allow manual entry at checkout
          ...(input.promotionCodeId
            ? { discounts: [{ promotion_code: input.promotionCodeId }] }
            : { allow_promotion_codes: true }),
          success_url: `${origin}/cpd-success?session_id={CHECKOUT_SESSION_ID}&cpd_id=${id}`,
          cancel_url: `${origin}/cpd?cancelled=true`,
        });

        // Update CPD request with session ID
        await updateCpdStripeSession(id, session.id);

        return {
          checkoutUrl: session.url,
          cpdRequestId: id,
        };
      }),

    /** Get a CPD request by ID (for success page) */
    get: publicProcedure
      .input(z.object({ cpdId: z.number(), sessionId: z.string().min(1) }))
      .query(async ({ input }) => {
        const cpd = await getCpdRequestById(input.cpdId);
        if (!cpd || cpd.stripeSessionId !== input.sessionId)
          throw new Error("CPD request not found");
        return {
          id: cpd.id,
          contactName: cpd.contactName,
          companyName: cpd.companyName,
          email: cpd.email,
          format: cpd.format,
          preferredDate: cpd.preferredDate,
          attendees: cpd.attendees,
          paymentStatus: cpd.paymentStatus,
          createdAt: cpd.createdAt,
        };
      }),
  }),

  // Promotional code validation
  promo: router({
    /** Validate a Stripe promotion code — returns discount details if valid */
    validate: publicProcedure
      .input(z.object({ code: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const stripe = getStripe("checkout");
        // Search for active promotion codes matching the entered code
        const promoCodes = await stripe.promotionCodes.list({
          code: input.code,
          active: true,
          limit: 1,
          expand: ["data.promotion.coupon"],
        });

        if (promoCodes.data.length === 0) {
          return {
            valid: false,
            message: "Invalid or expired promotion code",
          } as const;
        }

        const promoCode = promoCodes.data[0];
        // The promotion sub-object holds the coupon reference (expanded)
        const promotion = promoCode.promotion;
        if (promotion.type !== "coupon" || !promotion.coupon) {
          return {
            valid: false,
            message: "This promotion code type is not supported",
          } as const;
        }
        const coupon = promotion.coupon as Stripe.Coupon;

        // Check coupon is still valid (not expired, not max redemptions reached)
        if (!coupon.valid) {
          return {
            valid: false,
            message: "This promotion code is no longer valid",
          } as const;
        }

        // Build human-readable discount description
        let discountDescription: string;
        let discountedDesignPrice: number | null = null;
        let discountedCpdPrice: number | null = null;

        if (coupon.percent_off) {
          discountDescription = `${coupon.percent_off}% off`;
          discountedDesignPrice = Math.round(
            PRODUCT.priceGBP * (1 - coupon.percent_off / 100)
          );
          discountedCpdPrice = Math.round(
            CPD_PRODUCT.priceGBP * (1 - coupon.percent_off / 100)
          );
        } else if (coupon.amount_off) {
          discountDescription = `${formatPrice(coupon.amount_off)} off`;
          discountedDesignPrice = Math.max(
            0,
            PRODUCT.priceGBP - coupon.amount_off
          );
          discountedCpdPrice = Math.max(
            0,
            CPD_PRODUCT.priceGBP - coupon.amount_off
          );
        } else {
          discountDescription = "Discount applied";
        }

        return {
          valid: true,
          promotionCodeId: promoCode.id,
          code: promoCode.code,
          discountDescription,
          percentOff: coupon.percent_off ?? null,
          amountOff: coupon.amount_off ?? null,
          discountedDesignPrice,
          discountedCpdPrice,
          name: coupon.name ?? null,
        } as const;
      }),
  }),

  // Admin panel procedures (role === 'admin' only)
  admin: router({
    activity: adminProcedure.query(() => serviceCounts()),
    /** Dashboard stats: user count, design count, revenue */
    stats: adminProcedure.query(async () => {
      const stats = await getAdminStats();
      return {
        ...stats,
        totalRevenueFormatted: formatPrice(stats.totalRevenuePence),
      };
    }),

    /** List all registered users with design counts */
    users: adminProcedure.query(async () => {
      return getAllUsers();
    }),

    /** List all designs/certificates with user info */
    designs: adminProcedure.query(async () => {
      return getAllDesigns();
    }),

    /** List all CPD requests */
    cpdRequests: adminProcedure.query(async () => {
      return getAllCpdRequests();
    }),

    /** Update CPD request status */
    updateCpdStatus: adminProcedure
      .input(
        z.object({
          id: z.number(),
          status: z.enum([
            "new",
            "contacted",
            "confirmed",
            "completed",
            "cancelled",
          ]),
        })
      )
      .mutation(async ({ input }) => {
        await updateCpdRequestStatus(input.id, input.status);
        return { success: true };
      }),

    /** Get a specific design with full data (admin — no user restriction) */
    designDetail: adminProcedure
      .input(z.object({ designId: z.number() }))
      .query(async ({ input }) => {
        const design = await getDesignByIdAdmin(input.designId);
        if (!design) throw new Error("Design not found");
        return {
          ...design,
          issueDetails: design.reviewNotes
            ? readProjectPack(design.termsVersion, design.reviewNotes)
            : null,
          configuredReviewer: process.env.REVIEWER_NAME || null,
          certificate: CERTIFICATE,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
