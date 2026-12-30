import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, Package, Warehouse, FileText, ClipboardList, Truck,
  ShoppingCart, Wallet, Calculator, UserCog, BarChart3, Settings, Menu, X,
  Sun, Moon, LogOut, Receipt, ShieldCheck,
} from 'lucide-react'
import CompanySwitcher from './CompanySwitcher'
import { useAuth } from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { useTheme } from '../context/ThemeContext'

const NAV = [
  { to: '/app', label: 'Panel', icon: LayoutDashboard, module: 'dashboard', end: true },
  { to: '/app/clientes', label: 'Clientes', icon: Users, module: 'customers' },
  { to: '/app/productos', label: 'Productos', icon: Package, module: 'products' },
  { to: '/app/inventario', label: 'Inventario', icon: Warehouse, module: 'inventory' },
  { to: '/app/facturas', label: 'Facturación', icon: FileText, module: 'invoices' },
  { to: '/app/cotizaciones', label: 'Cotizaciones', icon: ClipboardList, module: 'quotes' },
  { to: '/app/compras', label: 'Compras', icon: Truck, module: 'purchases' },
  { to: '/app/pos', label: 'Punto de venta', icon: ShoppingCart, module: 'pos' },
  { to: '/app/finanzas', label: 'Finanzas', icon: Wallet, module: 'finance' },
  { to: '/app/contabilidad', label: 'Contabilidad', icon: Calculator, module: 'accounting' },
  { to: '/app/empleados', label: 'Empleados', icon: UserCog, module: 'employees' },
  { to: '/app/reportes', label: 'Reportes', icon: BarChart3, module: 'reports' },
  { to: '/app/configuracion', label: 'Configuración', icon: Settings, module: 'settings' },
]

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const { profile, signOut } = useAuth()
  const { permissions, loading, activeCompany } = useCompany()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()

  const visibleNav = NAV.filter((item) => loading || permissions.has(`${item.module}:view`))

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen flex bg-ink-50 dark:bg-ink-950">
      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 bg-white dark:bg-ink-900 border-r border-ink-200 dark:border-ink-800
        flex flex-col transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="h-16 flex items-center gap-2 px-4 border-b border-ink-200 dark:border-ink-800">
          <div className="bg-brand-600 text-white p-1.5 rounded-lg">
            <Receipt size={18} />
          </div>
          <span className="font-semibold text-ink-900 dark:text-white">NEXUS BILLING</span>
          <button className="ml-auto lg:hidden text-ink-400" onClick={() => setOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="p-3 border-b border-ink-200 dark:border-ink-800">
          <CompanySwitcher />
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300'
                    : 'text-ink-600 dark:text-ink-300 hover:bg-ink-50 dark:hover:bg-ink-800'
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
          {activeCompany?.role_key === 'owner' && (
            <NavLink
              to="/app/superadmin"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  isActive ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300' : 'text-ink-600 dark:text-ink-300 hover:bg-ink-50 dark:hover:bg-ink-800'
                }`
              }
            >
              <ShieldCheck size={18} />
              Panel SaaS
            </NavLink>
          )}
        </nav>

        <div className="p-3 border-t border-ink-200 dark:border-ink-800">
          <div className="flex items-center gap-2 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-ink-200 dark:bg-ink-700 flex items-center justify-center text-xs font-semibold text-ink-600 dark:text-ink-200 shrink-0">
              {profile?.full_name?.slice(0, 2).toUpperCase() ?? 'US'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate text-ink-800 dark:text-ink-100">{profile?.full_name || 'Usuario'}</p>
              <p className="text-xs text-ink-400 truncate">{profile?.email}</p>
            </div>
          </div>
          <div className="flex gap-1 mt-1">
            <NavLink to="/app/perfil" className="btn-ghost flex-1 text-xs justify-center">
              Mi perfil
            </NavLink>
            <button onClick={handleSignOut} className="btn-ghost text-xs text-red-600">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-ink-900 border-b border-ink-200 dark:border-ink-800 flex items-center gap-3 px-4">
          <button className="lg:hidden text-ink-500" onClick={() => setOpen(true)}>
            <Menu size={22} />
          </button>
          <input
            className="input max-w-xs hidden sm:block"
            placeholder="Buscar en NEXUS BILLING..."
          />
          <div className="ml-auto flex items-center gap-2">
            <button onClick={toggle} className="btn-ghost p-2" title="Cambiar tema">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
