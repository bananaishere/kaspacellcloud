const name = 'Kaspa CellCloud';
const url = 'https://kaspacell.cloud/';
const title = name + ' | Verifiable publishing for websites and files';
const description = 'Publish websites and files to community-run storage. Your browser verifies every byte, your wallet signs payment and authorship, and Kaspa Testnet-10 records the commitment.';
const image = url + 'brand/cellcloud-social.jpg';
const alt = 'Kaspa CellCloud — publish websites and files and verify every byte';
const socialImage = image + '?v=3';

export const publicSiteMetadata = `<title>${title}</title>
<meta name="description" content="${description}">
<meta name="application-name" content="${name}">
<meta name="theme-color" content="#071a21">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${name}">
<meta property="og:locale" content="en_US">
<meta property="og:locale:alternate" content="pt_PT">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:secure_url" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${socialImage}">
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
