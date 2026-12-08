/**
 * LIVORA - Datos de productos
 */
const LEVEECEIA_PRODUCTS = [
  /* LENCERÍA */
  {
    id: 1,
    name: 'Conjunto Aurora',
    category: 'Conjuntos',
    line: 'lenceria',
    price: 42900,
    oldPrice: 52000,
    image: 'assets/images/product-3.jpg',
    description: 'Conjunto completo en encaje y satén. La pieza perfecta para sentirte única.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'conjunto-aurora'
  },
  {
    id: 2,
    name: 'Conjunto Midnight',
    category: 'Conjuntos',
    line: 'lenceria',
    price: 45900,
    oldPrice: null,
    image: 'assets/images/product-7.svg',
    description: 'Conjunto en tonos bordo oscuro con detalles dorados. Edición limitada.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'conjunto-midnight'
  },
  {
    id: 3,
    name: 'Conjunto Encaje Burgundy',
    category: 'Conjuntos',
    line: 'lenceria',
    price: 44900,
    oldPrice: null,
    image: 'assets/images/product-1.jpg',
    description: 'Conjunto de encaje francés con tirantes ajustables y acabado premium.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'conjunto-encaje-burgundy'
  },
  {
    id: 4,
    name: 'Body Elegance',
    category: 'Bodies',
    line: 'lenceria',
    price: 35900,
    oldPrice: null,
    image: 'assets/images/product-4.jpg',
    description: 'Body de encaje con escote profundo. Diseño sofisticado y sensual.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'body-elegance'
  },

  /* PORTACOSMÉTICOS */
  {
    id: 5,
    name: 'Portacosmético Riviera',
    category: 'Portacosméticos',
    line: 'portacosmeticos',
    price: 18900,
    oldPrice: null,
    image: 'assets/images/placeholder-portacosmetico.svg',
    description: 'Neceser amplio con interior forrado y cierre premium. Ideal para tu rutina diaria.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'portacosmetico-riviera'
  },
  {
    id: 6,
    name: 'Organizador de Viaje Bloom',
    category: 'Portacosméticos',
    line: 'portacosmeticos',
    price: 22900,
    oldPrice: null,
    image: 'assets/images/placeholder-portacosmetico.svg',
    description: 'Organizador compacto con compartimentos para maquillaje y skincare. Perfecto para viajar.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'organizador-viaje-bloom'
  },
  {
    id: 7,
    name: 'Estuche Essential',
    category: 'Portacosméticos',
    line: 'portacosmeticos',
    price: 14900,
    oldPrice: null,
    image: 'assets/images/placeholder-portacosmetico.svg',
    description: 'Estuche pequeño para llevar tus imprescindibles en la cartera con estilo LIVORA.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'estuche-essential'
  },

  /* MAQUILLAJE */
  {
    id: 8,
    name: 'Gloss Nude Rose',
    category: 'Maquillaje',
    line: 'maquillaje',
    price: 9900,
    oldPrice: null,
    image: 'assets/images/placeholder-maquillaje.svg',
    description: 'Gloss de brillo suave con tono nude rosado. Hidratación y acabado luminoso.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'gloss-nude-rose'
  },
  {
    id: 9,
    name: 'Labial Velvet Burgundy',
    category: 'Maquillaje',
    line: 'maquillaje',
    price: 12900,
    oldPrice: null,
    image: 'assets/images/placeholder-maquillaje.svg',
    description: 'Labial cremoso de acabado aterciopelado en tono burgundy, el sello LIVORA.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'labial-velvet-burgundy'
  },
  {
    id: 10,
    name: 'Set Glow Essentials',
    category: 'Maquillaje',
    line: 'maquillaje',
    price: 24900,
    oldPrice: null,
    image: 'assets/images/placeholder-maquillaje.svg',
    description: 'Set de maquillaje con esenciales para un look natural y radiante todos los días.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'set-glow-essentials'
  },

  /* ACCESORIOS */
  {
    id: 11,
    name: 'Billetera LIVORA',
    category: 'Accesorios',
    line: 'accesorios',
    price: 19900,
    oldPrice: null,
    image: 'assets/images/placeholder-accesorios.svg',
    description: 'Billetera práctica y elegante para acompañarte todos los días, con el estilo LIVORA.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'billetera-livora'
  },
  {
    id: 12,
    name: 'Cartera Mini Essential',
    category: 'Accesorios',
    line: 'accesorios',
    price: 34900,
    oldPrice: null,
    image: 'assets/images/placeholder-accesorios.svg',
    description: 'Cartera compacta ideal para tus salidas. Diseño delicado y funcional.',
    badge: 'Nuevo',
    status: 'disponible',
    slug: 'cartera-mini-essential'
  },
  {
    id: 13,
    name: 'Accesorio Personalizado',
    category: 'Accesorios',
    line: 'accesorios',
    price: 0,
    oldPrice: null,
    image: 'assets/images/placeholder-accesorios.svg',
    description: 'Consultanos por opciones y modelos disponibles. Te ayudamos a elegir el accesorio ideal.',
    badge: 'A pedido',
    status: 'disponible',
    consultWhatsApp: true,
    slug: 'accesorio-personalizado'
  }
];

function formatPrice(price) {
  if (!price || price <= 0) return (typeof t === 'function' ? t('priceOnRequest') : 'Consultar');
  return LEVEECEIA_CONFIG.currency + price.toLocaleString('es-AR');
}

function getProductsByCategory(category) {
  if (!category || category === 'all') return LEVEECEIA_PRODUCTS;
  return LEVEECEIA_PRODUCTS.filter(p =>
    p.category.toLowerCase() === category.toLowerCase() ||
    (p.line && p.line.toLowerCase() === category.toLowerCase())
  );
}

function getProductsByLine(line) {
  if (!line || line === 'all') return LEVEECEIA_PRODUCTS;
  return LEVEECEIA_PRODUCTS.filter(p => p.line === line);
}

function getProductById(id) {
  return LEVEECEIA_PRODUCTS.find(p => p.id === parseInt(id));
}

function searchProducts(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return LEVEECEIA_PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.category.toLowerCase().includes(q) ||
    (p.line && p.line.toLowerCase().includes(q)) ||
    p.description.toLowerCase().includes(q)
  );
}
