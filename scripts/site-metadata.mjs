const name = 'Kaspa CellCloud';
const url = 'https://kaspacell.cloud/';
const title = name + ' | Verifiable Web Publishing';
const description = 'Your apps and files. A cloud run by the community. Publish on Kaspa Testnet-10, verify every byte in your browser, and share a link that stays the same as you update.';
const image = url + 'brand/cellcloud-social.jpg';
const alt = 'Kaspa CellCloud logo and Decentralized Data on a dark blue background';

export const publicSiteMetadata = `<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${name}">
<meta property="og:locale" content="en_US">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}?v=2">
<meta name="twitter:image:alt" content="${alt}">
<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name,
  alternateName: 'CellCloud',
  url,
  description,
  inLanguage: ['en', 'pt-PT'],
})}</script>`;
