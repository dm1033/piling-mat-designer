import "./pages/calculator.css";
import "./pages/legal.css";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { lazy, Suspense } from "react";
import Home from "./pages/Home";
import SiteFrame from "./components/SiteFrame";
const Legal = lazy(() => import("./pages/Legal"));
const Calculator = lazy(() => import("./pages/Calculator"));
const Reference = lazy(() => import("./pages/Reference"));
const Status = lazy(() => import("./pages/Status"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const Account = lazy(() => import("./pages/Account"));
const Redeem = lazy(() => import("./pages/Redeem"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminDesigns = lazy(() => import("./pages/admin/AdminDesigns"));
const AdminDesignDetail = lazy(() => import("./pages/admin/AdminDesignDetail"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogArticle = lazy(() => import("./pages/BlogArticle"));
const CPD = lazy(() => import("./pages/CPD"));
const AdminCpdRequests = lazy(() => import("./pages/admin/AdminCpdRequests"));
const CpdSuccess = lazy(() => import("./pages/CpdSuccess"));
const ForContractors = lazy(() => import("./pages/ForContractors"));
const Partner = lazy(() => import("./pages/Partner"));

function Router() {
  return (
    <Switch>
      {/* Public & authenticated routes */}
      <Route path="/" component={Home} />
      <Route path="/terms" component={Legal} />
      <Route path="/privacy" component={Legal} />
      <Route path="/cookies" component={Legal} />
      <Route path="/calculator" component={Calculator} />
      <Route path="/reference" component={Reference} />
      <Route path="/payment-success" component={PaymentSuccess} />
      <Route path="/status" component={Status} />
      <Route path="/account" component={Account} />
      <Route path="/my-designs" component={Account} />
      <Route path="/redeem" component={Redeem} />
      <Route path="/blog" component={Blog} />
      <Route path="/blog/:slug" component={BlogArticle} />
      <Route path="/cpd" component={CPD} />
      <Route path="/cpd-success" component={CpdSuccess} />
      <Route path="/for-contractors">
        <ForContractors />
      </Route>
      <Route path="/partner" component={Partner} />

      {/* Admin routes — wrapped in AdminLayout with role check */}
      <Route path="/admin" nest>
        <AdminLayout>
          <Switch>
            <Route path="/" component={AdminDashboard} />
            <Route path="/users" component={AdminUsers} />
            <Route path="/designs" component={AdminDesigns} />
            <Route path="/designs/:id" component={AdminDesignDetail} />
            <Route path="/cpd-requests" component={AdminCpdRequests} />
            <Route component={NotFound} />
          </Switch>
        </AdminLayout>
      </Route>

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <SiteFrame>
            <Suspense
              fallback={
                <p role="status" className="min-h-screen p-8">
                  Loading…
                </p>
              }
            >
              <Router />
            </Suspense>
          </SiteFrame>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
