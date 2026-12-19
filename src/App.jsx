import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/layout/AdminLayout';
import ProtectedRoute from './components/common/ProtectedRoute';
import { LoadingBlock } from './components/common/StateBlocks';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));
const OrderDetails = lazy(() => import('./pages/OrderDetails'));
const Products = lazy(() => import('./pages/Products'));
const Categories = lazy(() => import('./pages/Categories'));
const AddProduct = lazy(() => import('./pages/AddProduct'));
const EditProduct = lazy(() => import('./pages/EditProduct'));
const Promotions = lazy(() => import('./pages/Promotions'));
const Customers = lazy(() => import('./pages/Customers'));
const CustomerDetails = lazy(() => import('./pages/CustomerDetails'));
const Settings = lazy(() => import('./pages/Settings'));

function PageSuspense({ children }) {
  return (
    <Suspense fallback={<LoadingBlock label="Loading page…" rows={4} />}>
      {children}
    </Suspense>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<PageSuspense><Dashboard /></PageSuspense>} />
          <Route path="/orders" element={<PageSuspense><Orders /></PageSuspense>} />
          <Route path="/orders/:id" element={<PageSuspense><OrderDetails /></PageSuspense>} />
          <Route path="/products" element={<PageSuspense><Products /></PageSuspense>} />
          <Route path="/categories" element={<PageSuspense><Categories /></PageSuspense>} />
          <Route path="/products/new" element={<PageSuspense><AddProduct /></PageSuspense>} />
          <Route path="/products/:id/edit" element={<PageSuspense><EditProduct /></PageSuspense>} />
          <Route path="/promotions" element={<PageSuspense><Promotions /></PageSuspense>} />
          <Route path="/customers" element={<PageSuspense><Customers /></PageSuspense>} />
          <Route path="/customers/:id" element={<PageSuspense><CustomerDetails /></PageSuspense>} />
          <Route path="/settings" element={<PageSuspense><Settings /></PageSuspense>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
