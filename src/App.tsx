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
