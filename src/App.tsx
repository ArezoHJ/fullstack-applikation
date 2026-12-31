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

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('sv');
    const filtered = products
      .filter((product) => !selectedCategory || product.slug === selectedCategory)
      .filter(
        (product) =>
          !query ||
          product.name.toLocaleLowerCase('sv').includes(query) ||
          product.description.toLocaleLowerCase('sv').includes(query),
      );
    return filtered.sort((left, right) => {
      if (sort === 'price-asc') return left.price - right.price;
      if (sort === 'price-desc') return right.price - left.price;
      if (sort === 'name') return left.name.localeCompare(right.name, 'sv');
      return Number(right.featured) - Number(left.featured) || left.id - right.id;
    });
  }, [products, search, selectedCategory, sort]);

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const cartTotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);

  async function loadProducts() {
    const [productData, categoryData] = await Promise.all([
      api<Product[]>('/products'),
      api<Category[]>('/categories'),
    ]);
    setProducts(productData);
    setCategories(categoryData);
  }

  useEffect(() => {
    void loadProducts().catch(() =>
      setNotice('Butiken kunde inte laddas. Kontrollera att servern körs.'),
    );
  }, []);

  useEffect(() => {
    if (!token) return;
    void api<User>('/auth/me', {}, token)
      .then(setUser)
      .catch(() => {
        localStorage.removeItem('formfynd-token');
        setToken(null);
      });
  }, [token]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function addToCart(product: Product) {
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) {
        return current.map((line) =>
          line.product.id === product.id
            ? { ...line, quantity: Math.min(line.quantity + 1, product.stock) }
            : line,
        );
      }
      return [...current, { product, quantity: 1 }];
    });
    setNotice(`${product.name} lades i varukorgen`);
  }

  function changeQuantity(productId: number, delta: number) {
    setCart((current) =>
      current
        .map((line) =>
          line.product.id === productId
            ? { ...line, quantity: Math.min(line.product.stock, line.quantity + delta) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  function logout() {
    localStorage.removeItem('formfynd-token');
    setToken(null);
    setUser(null);
    setOrders([]);
    setDrawer(null);
    setNotice('Du har loggat ut.');
  }

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError('');
    try {
      const result = await api<{ token: string; user: User }>(`/auth/${authMode}`, {
        method: 'POST',
        body: JSON.stringify({
          ...(authMode === 'register' ? { name: authName } : {}),
          email: authEmail,
          password: authPassword,
        }),
      });
      localStorage.setItem('formfynd-token', result.token);
      setToken(result.token);
      setUser(result.user);
      setDrawer(null);
      setAuthPassword('');
      setNotice(
        `Välkommen${authMode === 'register' ? '' : ' tillbaka'}, ${result.user.name.split(' ')[0]}!`,
      );
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Inloggningen misslyckades.');
    }
  }

  async function showAccount() {
    if (!user) {
      setAuthMode('login');
      setAuthError('');
      setDrawer('auth');
      return;
    }
    setDrawer('account');
    try {
      setOrders(await api<Order[]>('/orders', {}, token));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Orderhistoriken kunde inte hämtas.');
    }
  }

  async function checkout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !user) {
      setAuthMode('login');
      setDrawer('auth');
      return;
    }
    setIsCheckingOut(true);
    setCheckoutError('');
    try {
      const result = await api<{ id: number; total: number }>(
        '/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
            shippingName,
            shippingAddress,
          }),
        },
        token,
      );
      setCart([]);
      setDrawer(null);
      setNotice(`Tack för din beställning! Order #${result.id} är bekräftad.`);
      await loadProducts();
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : 'Beställningen kunde inte genomföras.',
      );
    } finally {
      setIsCheckingOut(false);
    }
  }

  function beginEdit(product: Product) {
    setEditingProduct(product.id);
    setProductForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      categoryId: String(product.categoryId),
      imageUrl: product.imageUrl,
      stock: String(product.stock),
      featured: product.featured,
    });
  }

  async function uploadImage(file: File) {
    const body = new FormData();
    body.append('image', file);
    const result = await api<{ imageUrl: string }>(
      '/admin/upload',
      { method: 'POST', body },
      token,
    );
    setProductForm((current) => ({ ...current, imageUrl: result.imageUrl }));
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setAdminMessage('');
    try {
      await api(
        editingProduct ? `/admin/products/${editingProduct}` : '/admin/products',
        {
          method: editingProduct ? 'PUT' : 'POST',
          body: JSON.stringify({
            ...productForm,
            price: Number(productForm.price),
            categoryId: Number(productForm.categoryId),
            stock: Number(productForm.stock),
          }),
        },
        token,
      );
      await loadProducts();
      setEditingProduct(null);
      setProductForm(emptyForm());
      setAdminMessage(editingProduct ? 'Produkten har uppdaterats.' : 'Produkten har lagts till.');
    } catch (error) {
      setAdminMessage(error instanceof Error ? error.message : 'Produkten kunde inte sparas.');
    } finally {
      setBusy(false);
    }
  }

  const featuredProducts = products.filter((product) => product.featured).slice(0, 3);

  return (
    <div className="app-shell">
      <div className="announcement">
        <span>Fri frakt över 800 kr</span>
        <span className="announcement-dot">✳</span>
        <span>Små saker, stor omtanke</span>
      </div>
      <header className="site-header">
        <button
          className="mobile-menu icon-button"
          aria-label="Öppna meny"
          onClick={() => setMobileMenu(!mobileMenu)}
        >
          <Menu size={21} />
        </button>
        <a
          className="brand"
          href="#"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <span className="brand-mark">f.</span>
          <span className="brand-text">
            form <i>&</i> fynd<small>SAKER ATT LEVA MED</small>
          </span>
        </a>
        <nav className={mobileMenu ? 'main-nav is-open' : 'main-nav'}>
          <a href="#shop" onClick={() => setMobileMenu(false)}>
            Handla
          </a>
          <a href="#story" onClick={() => setMobileMenu(false)}>
            Vår filosofi
          </a>
          <a href="#favorites" onClick={() => setMobileMenu(false)}>
            Utvalt
          </a>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button"
            aria-label="Sök"
            onClick={() => setSearchOpen(!searchOpen)}
          >
            <Search size={20} />
          </button>
          <button
            className="icon-button account-button"
            aria-label="Mitt konto"
            onClick={() => void showAccount()}
          >
            <UserRound size={20} />
          </button>
          <button
            className="icon-button bag-button"
            aria-label={`Varukorg, ${cartCount} varor`}
            onClick={() => setDrawer('cart')}
          >
            <ShoppingBag size={20} />
            <span className="bag-count">{cartCount}</span>
          </button>
        </div>
      </header>
      {searchOpen && (
        <div className="search-bar">
          <Search size={18} />
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Vad letar du efter?"
          />
          {search && (
            <button
              className="icon-button"
              onClick={() => setSearch('')}
              aria-label="Rensa sökning"
            >
              <X size={17} />
            </button>
          )}
        </div>
      )}
      <main>
        <section className="hero">
          <img
            className="hero-image"
            src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=2200&q=90"
            alt="Ljust och omsorgsfullt inrett vardagsrum"
          />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="eyebrow">
              <span /> OMSORGSFULLT UTVALT, VARJE DAG
            </span>
            <h1>
              Saker att leva
              <br />
              <em>lite bättre</em> med.
            </h1>
            <p>
              Vackra, användbara ting med omtanke i varje detalj.
              <br className="desktop-break" /> Gjorda för att användas och älskas länge.
            </p>
            <a className="button button-dark" href="#shop">
              Upptäck sortimentet <ArrowRight size={16} />
            </a>
          </div>
          <div className="hero-caption">
            FORM, FUNKTION & EN LUGNARE VARDAG <span>01 — 04</span>
          </div>
          <div className="hero-stamp">
            <span>UTVALT</span>
            <strong>
              med
              <br />
              omtanke
            </strong>
            <Leaf size={17} />
          </div>
        </section>

        <section className="benefits" aria-label="Våra löften">
          <div>
            <Leaf size={19} />
            <span>Utvalt med omtanke</span>
          </div>
          <span className="benefit-divider" />
          <div>
            <Truck size={20} />
            <span>Fraktfritt över 800 kr</span>
          </div>
          <span className="benefit-divider" />
          <div>
            <ShieldCheck size={19} />
            <span>Trygg & enkel betalning</span>
          </div>
        </section>

        <section className="shop-section section-wrap" id="shop">
          <div className="section-heading">
            <div>
              <span className="eyebrow dark-eyebrow">HANDPLOCKAT FÖR DIG</span>
              <h2>Fint för vardagen.</h2>
            </div>
            <p>
              Genomtänkta favoriter som gör
              <br />
              lite mer av det lilla.
            </p>
          </div>
          <div className="shop-toolbar">
            <div className="category-list">
              <button
                className={!selectedCategory ? 'category-pill active' : 'category-pill'}
                onClick={() => setSelectedCategory('')}
              >
                Allt fint <span>{products.length}</span>
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  className={
                    selectedCategory === category.slug ? 'category-pill active' : 'category-pill'
                  }
                  onClick={() => setSelectedCategory(category.slug)}
                >
                  {category.name}
                </button>
              ))}
            </div>
            <label className="sort-select">
              <ArrowDownUp size={15} />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="Sortera produkter"
              >
                <option value="featured">Utvalt</option>
                <option value="price-asc">Pris: lägst först</option>
                <option value="price-desc">Pris: högst först</option>
                <option value="name">Namn A–Ö</option>
              </select>
              <ChevronDown size={14} />
            </label>
          </div>
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={() => setActiveProduct(product)}
                onAdd={() => addToCart(product)}
              />
            ))}
          </div>
          {filteredProducts.length === 0 && (
            <div className="empty-products">
              <Sparkles size={22} />
              <p>Inga saker hittades. Prova en annan sökning.</p>
            </div>
          )}
        </section>

        <section className="editorial" id="story">
          <div className="editorial-image">
            <img
              src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85"
              alt="Naturliga material och vackra detaljer i hemmet"
            />
            <span className="image-note">NATURLIGA MATERIAL. TIDLÖS FORM.</span>
          </div>
          <div className="editorial-copy">
            <span className="eyebrow dark-eyebrow">EN LITEN BUTIK MED EN STOR TANKE</span>
            <h2>
              Färre saker.
              <br />
              <em>Mer känsla.</em>
            </h2>
            <p>
              Vi tror på att omge sig med ting som betyder något. Därför letar vi efter fina former,
              bra material och människor som bryr sig om hur saker blir till.
            </p>
            <a className="text-link" href="#shop">
              Läs mer om vår filosofi <ArrowRight size={15} />
            </a>
            <span className="editorial-flower">✳</span>
          </div>
        </section>

        <section className="favorites-section section-wrap" id="favorites">
          <div className="section-heading compact-heading">
            <div>
              <span className="eyebrow dark-eyebrow">VÅRA JUST NU-FAVORITER</span>
              <h2>Små guldkorn.</h2>
            </div>
            <a className="text-link" href="#shop">
              Se alla produkter <ArrowRight size={15} />
            </a>
          </div>
          <div className="favorites-grid">
            {featuredProducts.slice(0, 3).map((product, index) => (
              <button
                className={`favorite-tile favorite-${index + 1}`}
                key={product.id}
                onClick={() => setActiveProduct(product)}
              >
                <img src={product.imageUrl} alt={product.name} />
                <span>
                  {product.category} <i>↗</i>
                </span>
                <strong>{product.name}</strong>
              </button>
            ))}
            {featuredProducts.length === 0 && (
              <p className="muted">Våra utvalda favoriter kommer snart.</p>
            )}
          </div>
        </section>

        <section className="newsletter">
          <div className="newsletter-icon">f.</div>
          <span className="eyebrow">EN LITEN HÄLSNING DÅ OCH DÅ</span>
          <h2>Fint i din inkorg.</h2>
          <p>Nya favoriter, omtänksamma tips och en gnutta vardagsinspiration.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setNotice('Tack! Du finns nu med på vår lista.');
            }}
          >
            <input type="email" placeholder="Din e-postadress" required />
            <button className="button button-dark" type="submit">
              Jag vill vara med <ArrowRight size={15} />
            </button>
          </form>
          <small>Inget brus. Bara fint. Avsluta när du vill.</small>
        </section>
      </main>
      <footer className="site-footer">
        <a className="brand footer-brand" href="#">
          <span className="brand-mark">f.</span>
          <span className="brand-text">
            form <i>&</i> fynd<small>SAKER ATT LEVA MED</small>
          </span>
        </a>
        <span>Små saker, stor omtanke.</span>
        <span>© Form & Fynd 2026</span>
      </footer>

      {activeProduct && (
        <ProductModal
          product={activeProduct}
          onClose={() => setActiveProduct(null)}
          onAdd={() => {
            addToCart(activeProduct);
            setActiveProduct(null);
          }}
        />
      )}
      {drawer && (
        <div
          className="overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDrawer(null);
          }}
        >
          <aside className="side-drawer" aria-label={drawer === 'cart' ? 'Varukorg' : 'Konto'}>
            <div className="drawer-heading">
              <div>
                <span className="eyebrow dark-eyebrow">
                  {drawer === 'cart'
                    ? 'DINA UTVALDA FAVORITER'
                    : drawer === 'admin'
                      ? 'BUTIKENS VERKTYG'
                      : drawer === 'account'
                        ? 'DITT FORMFYND'
                        : 'VÄLKOMMEN HIT'}
                </span>
                <h2>
                  {drawer === 'cart'
                    ? `Varukorg (${cartCount})`
                    : drawer === 'admin'
                      ? 'Produkter'
                      : drawer === 'account'
                        ? `Hej, ${user?.name.split(' ')[0]}`
                        : authMode === 'login'
                          ? 'Välkommen tillbaka.'
                          : 'Bli en del av oss.'}
                </h2>
              </div>
              <button className="icon-button" aria-label="Stäng" onClick={() => setDrawer(null)}>
                <X size={21} />
              </button>
            </div>
            {drawer === 'cart' && (
              <CartContents
                cart={cart}
                total={cartTotal}
                onChange={changeQuantity}
                onCheckout={checkout}
                user={user}
                shippingName={shippingName}
                setShippingName={setShippingName}
                shippingAddress={shippingAddress}
                setShippingAddress={setShippingAddress}
                error={checkoutError}
                isCheckingOut={isCheckingOut}
                onLogin={() => {
                  setAuthMode('login');
                  setDrawer('auth');
                }}
              />
            )}
            {drawer === 'auth' && (
              <form className="auth-form" onSubmit={(event) => void submitAuth(event)}>
                {authMode === 'register' && (
                  <label>
                    Ditt namn
                    <input
                      value={authName}
                      onChange={(event) => setAuthName(event.target.value)}
                      required
                      minLength={2}
                      placeholder="För- och efternamn"
                    />
                  </label>
                )}
                <label>
                  E-postadress
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(event) => setAuthEmail(event.target.value)}
                    required
                    placeholder="du@exempel.se"
                  />
                </label>
                <label>
                  Lösenord
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                    required
                    minLength={8}
                    placeholder="Minst 8 tecken"
                  />
                </label>
                {authError && <p className="form-error">{authError}</p>}
                <button className="button button-dark full-button" type="submit">
                  {authMode === 'login' ? 'Logga in' : 'Skapa konto'} <ArrowRight size={16} />
                </button>
                <p className="auth-switch">
                  {authMode === 'login' ? 'Inte medlem ännu?' : 'Har du redan ett konto?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode(authMode === 'login' ? 'register' : 'login');
                      setAuthError('');
                    }}
                  >
                    {authMode === 'login' ? 'Skapa konto' : 'Logga in'}
                  </button>
                </p>
                <p className="demo-hint">Admin-demo: admin@formfynd.se · FormFynd2026!</p>
              </form>
            )}
            {drawer === 'account' && (
              <div className="account-content">
                <div className="account-card">
                  <span>INLOGGAD SOM</span>
                  <strong>{user?.email}</strong>
                  <span>Kontotyp: {user?.role === 'admin' ? 'Administratör' : 'Kund'}</span>
                </div>
                {user?.role === 'admin' && (
                  <button
                    className="button button-outline full-button"
                    onClick={() => {
                      setDrawer('admin');
                      setAdminMessage('');
                    }}
                  >
                    Hantera produkter <ArrowRight size={15} />
                  </button>
                )}
                <div className="order-list">
                  <h3>Din orderhistorik</h3>
                  {orders.length ? (
                    orders.map((order) => (
                      <div className="order-card" key={order.id}>
                        <div>
                          <strong>Order #{order.id}</strong>
                          <span>{new Date(order.createdAt).toLocaleDateString('sv-SE')}</span>
                        </div>
                        <strong>{money(order.total)}</strong>
                        <p>
                          {order.items.map((item) => `${item.quantity} × ${item.name}`).join(' · ')}
                        </p>
                        <small>{order.shippingAddress}</small>
                      </div>
                    ))
                  ) : (
                    <p className="muted">Du har inga beställningar ännu.</p>
                  )}
                </div>
                <button className="text-link logout-link" onClick={logout}>
                  Logga ut <ArrowRight size={15} />
                </button>
              </div>
            )}
            {drawer === 'admin' && (
              <div className="admin-content">
                <p className="admin-intro">Lägg till en ny produkt eller uppdatera en befintlig.</p>
                <form className="admin-form" onSubmit={(event) => void saveProduct(event)}>
                  <label>
                    Produktnamn
                    <input
                      value={productForm.name}
                      onChange={(event) =>
                        setProductForm({ ...productForm, name: event.target.value })
                      }
                      required
                      minLength={2}
                    />
                  </label>
                  <label>
                    Beskrivning
                    <textarea
                      value={productForm.description}
                      onChange={(event) =>
                        setProductForm({ ...productForm, description: event.target.value })
                      }
                      required
                      minLength={10}
                      rows={3}
                    />
                  </label>
                  <div className="form-row">
                    <label>
                      Pris (kr)
                      <input
                        type="number"
                        min="1"
                        value={productForm.price}
                        onChange={(event) =>
                          setProductForm({ ...productForm, price: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Lagersaldo
                      <input
                        type="number"
                        min="0"
                        value={productForm.stock}
                        onChange={(event) =>
                          setProductForm({ ...productForm, stock: event.target.value })
                        }
                        required
                      />
                    </label>
                  </div>
                  <label>
                    Kategori
                    <select
                      value={productForm.categoryId}
                      onChange={(event) =>
                        setProductForm({ ...productForm, categoryId: event.target.value })
                      }
                      required
                    >
                      <option value="">Välj kategori</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Bild-URL
                    <input
                      value={productForm.imageUrl}
                      onChange={(event) =>
                        setProductForm({ ...productForm, imageUrl: event.target.value })
                      }
                      placeholder="https://… eller ladda upp nedan"
                      required
                    />
                  </label>
                  <label className="upload-label">
                    Ladda upp produktbild
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file)
                          void uploadImage(file).catch((error: unknown) =>
                            setAdminMessage(
                              error instanceof Error
                                ? error.message
                                : 'Uppladdningen misslyckades.',
                            ),
                          );
                      }}
                    />
                  </label>
                  {productForm.imageUrl && (
                    <img
                      className="upload-preview"
                      src={productForm.imageUrl}
                      alt="Förhandsvisning av produktbild"
                    />
                  )}
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={productForm.featured}
                      onChange={(event) =>
                        setProductForm({ ...productForm, featured: event.target.checked })
                      }
                    />{' '}
                    Visa som utvald produkt
                  </label>
                  {adminMessage && (
                    <p
                      className={
                        adminMessage.includes('kunde') || adminMessage.includes('Kontrollera')
                          ? 'form-error'
                          : 'form-success'
                      }
                    >
                      {adminMessage}
                    </p>
                  )}
                  <button className="button button-dark full-button" type="submit" disabled={busy}>
                    {busy ? 'Sparar…' : editingProduct ? 'Spara ändringar' : 'Lägg till produkt'}{' '}
                    <ArrowRight size={16} />
                  </button>
                  {editingProduct && (
                    <button
                      type="button"
                      className="text-link cancel-edit"
                      onClick={() => {
                        setEditingProduct(null);
                        setProductForm(emptyForm());
                      }}
                    >
                      Avbryt redigering
                    </button>
                  )}
                </form>
                <div className="admin-product-list">
                  <h3>Produkter i butiken</h3>
                  {products.map((product) => (
                    <div key={product.id}>
                      <img src={product.imageUrl} alt="" />
                      <span>
                        {product.name}
                        <small>{money(product.price)}</small>
                      </span>
                      <button className="text-link" onClick={() => beginEdit(product)}>
                        Redigera
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
      {notice && (
        <div className="toast">
          <span className="toast-check">
            <Check size={15} />
          </span>
          {notice}
          <button
            className="icon-button"
            aria-label="Stäng meddelande"
            onClick={() => setNotice('')}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function ProductCard({
  product,
  onOpen,
  onAdd,
}: {
  product: Product;
  onOpen: () => void;
  onAdd: () => void;
}) {
  return (
    <article className="product-card">
      <button className="product-image-wrap" onClick={onOpen} aria-label={`Visa ${product.name}`}>
        <img src={product.imageUrl} alt={product.name} loading="lazy" />
        {product.featured && <span className="product-badge">UTVALT</span>}
        <span className="quick-view">
          Se produkt <ArrowRight size={14} />
        </span>
        <span className="product-heart">
          <Heart size={16} />
        </span>
      </button>
      <div className="product-meta">
        <span>{product.category}</span>
        <span>{product.stock > 0 ? 'I lager' : 'Slut i lager'}</span>
      </div>
      <div className="product-title-row">
        <button onClick={onOpen} className="product-title">
          {product.name}
        </button>
        <strong>{money(product.price)}</strong>
      </div>
      <button className="add-button" onClick={onAdd} disabled={product.stock < 1}>
        {product.stock < 1 ? 'Tillfälligt slut' : 'Lägg i varukorg'} <Plus size={14} />
      </button>
    </article>
  );
}

function ProductModal({
  product,
  onClose,
  onAdd,
}: {
  product: Product;
  onClose: () => void;
  onAdd: () => void;
}) {
  return (
    <div
      className="overlay product-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="product-modal">
        <button className="icon-button modal-close" aria-label="Stäng" onClick={onClose}>
          <X size={20} />
        </button>
        <div className="modal-image">
          <img src={product.imageUrl} alt={product.name} />
        </div>
        <div className="modal-copy">
          <span className="eyebrow dark-eyebrow">
            {product.category} · {product.stock > 0 ? 'FINNS I LAGER' : 'SLUT I LAGER'}
          </span>
          <h2>{product.name}</h2>
          <strong className="modal-price">{money(product.price)}</strong>
          <p>{product.description}</p>
          <p className="modal-detail">
            <Leaf size={16} /> Omsorgsfullt utvald, gjord för att användas länge.
          </p>
          <button
            className="button button-dark full-button"
            onClick={onAdd}
            disabled={product.stock < 1}
          >
            {product.stock > 0 ? 'Lägg i varukorg' : 'Tillfälligt slut'} <ShoppingBag size={16} />
          </button>
          <small>Fri frakt över 800 kr · Enkel retur</small>
        </div>
      </div>
    </div>
  );
}

function CartContents({
  cart,
  total,
  onChange,
  onCheckout,
  user,
  shippingName,
  setShippingName,
  shippingAddress,
  setShippingAddress,
  error,
  isCheckingOut,
  onLogin,
}: {
  cart: CartLine[];
  total: number;
  onChange: (productId: number, delta: number) => void;
  onCheckout: (event: React.FormEvent<HTMLFormElement>) => void;
  user: User | null;
  shippingName: string;
  setShippingName: (value: string) => void;
  shippingAddress: string;
  setShippingAddress: (value: string) => void;
  error: string;
  isCheckingOut: boolean;
  onLogin: () => void;
}) {
  if (!cart.length)
    return (
      <div className="empty-cart">
        <span className="empty-bag">
          <ShoppingBag size={24} />
        </span>
        <h3>Här var det tomt.</h3>
        <p>Fina saker väntar på att få följa med hem.</p>
        <button
          className="button button-dark"
          onClick={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })}
        >
          Till butiken <ArrowRight size={15} />
        </button>
      </div>
    );
  return (
    <div className="cart-content">
      <div className="cart-lines">
        {cart.map(({ product, quantity }) => (
          <div className="cart-line" key={product.id}>
            <img src={product.imageUrl} alt={product.name} />
            <div className="cart-line-info">
              <strong>{product.name}</strong>
              <span>{money(product.price)}</span>
              <div className="quantity-control">
                <button
                  aria-label={`Ta bort en ${product.name}`}
                  onClick={() => onChange(product.id, -1)}
                >
                  <Minus size={13} />
                </button>
                <span>{quantity}</span>
                <button
                  aria-label={`Lägg till en ${product.name}`}
                  onClick={() => onChange(product.id, 1)}
                  disabled={quantity >= product.stock}
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>
            <strong className="line-total">{money(product.price * quantity)}</strong>
          </div>
        ))}
      </div>
      <div className="cart-summary">
        <div>
          <span>Delsumma</span>
          <strong>{money(total)}</strong>
        </div>
        <div>
          <span>Frakt</span>
          <span>{total >= 800 ? 'Fri frakt' : 'Beräknas i kassan'}</span>
        </div>
        {total < 800 && (
          <p className="shipping-note">Du har {money(800 - total)} kvar till fri frakt.</p>
        )}
        <div className="total-row">
          <strong>Totalt</strong>
          <strong>{money(total)}</strong>
        </div>
      </div>
      {user ? (
        <form className="checkout-form" onSubmit={onCheckout}>
          <h3>Leveransuppgifter</h3>
          <label>
            Namn
            <input
              value={shippingName}
              onChange={(event) => setShippingName(event.target.value)}
              required
              minLength={2}
              placeholder="För- och efternamn"
            />
          </label>
          <label>
            Adress
            <input
              value={shippingAddress}
              onChange={(event) => setShippingAddress(event.target.value)}
              required
              minLength={5}
              placeholder="Gatuadress, postnummer och ort"
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="button button-dark full-button" type="submit" disabled={isCheckingOut}>
            {isCheckingOut ? 'Behandlar…' : 'Slutför din beställning'} <ArrowRight size={15} />
          </button>
          <small className="payment-note">
            <ShieldCheck size={14} /> Fiktiv betalning · Ingen debitering sker
          </small>
        </form>
      ) : (
        <div className="checkout-login">
          <p>Logga in eller skapa konto för att slutföra beställningen.</p>
          <button className="button button-dark full-button" onClick={onLogin}>
            Logga in för att beställa <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
