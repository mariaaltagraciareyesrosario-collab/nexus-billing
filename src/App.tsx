import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import { useAuth } from './context/AuthContext'
import { useCompany } from './context/CompanyContext'

import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import VerifyEmail from './pages/auth/VerifyEmail'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'

import CompanyWizard from './pages/app/CompanyWizard'
import AcceptInvitation from './pages/app/AcceptInvitation'
import Dashboard from './pages/app/Dashboard'
import Customers from './pages/app/Customers'
import Products from './pages/app/Products'
import Inventory from './pages/app/Inventory'
import Invoices from './pages/app/Invoices'
import InvoiceNew from './pages/app/InvoiceNew'
import InvoiceDetail from './pages/app/InvoiceDetail'
import Quotes from './pages/app/Quotes'
import Purchases from './pages/app/Purchases'
import Pos from './pages/app/Pos'
import Finance from './pages/app/Finance'
import Accounting from './pages/app/Accounting'
import Employees from './pages/app/Employees'
import Reports from './pages/app/Reports'
import SettingsPage from './pages/app/Settings'
import Profile from './pages/app/Profile'
import SuperAdmin from './pages/app/SuperAdmin'

function RequireCompany() {
  const { companies, loading } = useCompany()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-brand-600" size={28} />
      </div>
    )
  }
  if (companies.length === 0) return <Navigate to="/empresas/nueva" replace />
  return <AppLayout />
}

function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-brand-600" size={28} />
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/app" replace /> : <Login />} />
      <Route path="/registro" element={user ? <Navigate to="/app" replace /> : <Register />} />
      <Route path="/verificar" element={<VerifyEmail />} />
      <Route path="/recuperar" element={<ForgotPassword />} />
      <Route path="/restablecer" element={<ResetPassword />} />
      <Route
        path="/invitaciones/:token"
        element={
          <ProtectedRoute>
            <AcceptInvitation />
          </ProtectedRoute>
        }
      />
      <Route
        path="/empresas/nueva"
        element={
          <ProtectedRoute>
            <CompanyWizard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <RequireCompany />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="clientes" element={<Customers />} />
        <Route path="productos" element={<Products />} />
        <Route path="inventario" element={<Inventory />} />
        <Route path="facturas" element={<Invoices />} />
        <Route path="facturas/nueva" element={<InvoiceNew />} />
        <Route path="facturas/:id" element={<InvoiceDetail />} />
        <Route path="cotizaciones" element={<Quotes />} />
        <Route path="compras" element={<Purchases />} />
        <Route path="pos" element={<Pos />} />
        <Route path="finanzas" element={<Finance />} />
        <Route path="contabilidad" element={<Accounting />} />
        <Route path="empleados" element={<Employees />} />
        <Route path="reportes" element={<Reports />} />
        <Route path="configuracion" element={<SettingsPage />} />
        <Route path="perfil" element={<Profile />} />
        <Route path="superadmin" element={<SuperAdmin />} />
      </Route>
      <Route path="/" element={<Navigate to={user ? '/app' : '/login'} replace />} />
      <Route path="*" element={<Navigate to={user ? '/app' : '/login'} replace />} />
    </Routes>
  )
}

export default App
