import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ArrowRight,
  Check,
  ChevronDown,
  Heart,
  Leaf,
  Menu,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UserRound,
  X,
} from 'lucide-react';

type Category = { id: number; name: string; slug: string };
type Product = {
  id: number;
  categoryId: number;
  category: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  stock: number;
  featured: boolean;
};
type User = { id: number; name: string; email: string; role: 'customer' | 'admin' };
type CartLine = { product: Product; quantity: number };
type Order = {
  id: number;
  total: number;
  status: string;
  shippingName: string;
  shippingAddress: string;
  createdAt: string;
  items: Array<{ name: string; quantity: number; unitPrice: number; imageUrl: string }>;
};
type ProductForm = {
  name: string;
  description: string;
  price: string;
  categoryId: string;
  imageUrl: string;
  stock: string;
  featured: boolean;
};

const money = (amount: number) =>
  new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    maximumFractionDigits: 0,
  }).format(amount);

async function api<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api${path}`, { ...options, headers });
  const data: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Något gick fel. Försök igen.';
    throw new Error(message);
  }
  return data as T;
}

const emptyForm = (): ProductForm => ({
  name: '',
  description: '',
  price: '',
  categoryId: '',
  imageUrl: '',
  stock: '',
  featured: false,
});

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('formfynd-token'));
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sort, setSort] = useState('featured');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [drawer, setDrawer] = useState<'cart' | 'account' | 'admin' | 'auth' | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [notice, setNotice] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [shippingName, setShippingName] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [productForm, setProductForm] = useState<ProductForm>(emptyForm);
  const [editingProduct, setEditingProduct] = useState<number | null>(null);
  const [adminMessage, setAdminMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
