import {resourceBlob} from './resources.js';
import {createPdfPreview,PDF_PREVIEW_BYTES} from './pdf.js';

const previews=new Map([
 ...['png','jpg','jpeg','gif','webp','avif','bmp','ico'].map(ext=>[ext,'image']),
 ...['mp4','m4v','webm','ogv'].map(ext=>[ext,'video']),
 ...['mp3','m4a','aac','wav','oga','ogg','flac'].map(ext=>[ext,'audio']),
 ...['txt','md','markdown','json','csv','log','yaml','yml'].map(ext=>[ext,'text']),['pdf','pdf']
]);
export const previewKind=name=>previews.get(name.split('.').at(-1).toLowerCase())||null;
export const TEXT_PREVIEW_BYTES=256*1024;
export async function readTextPreview(blob){
 const truncated=blob.size>TEXT_PREVIEW_BYTES,bytes=await blob.slice(0,TEXT_PREVIEW_BYTES).arrayBuffer();
 try{return {text:new TextDecoder('utf-8',{fatal:true}).decode(bytes,{stream:truncated}),truncated};}
 catch{throw Error('VIEWER_TEXT_ENCODING_UNSUPPORTED');}
}
export function formatFileSize(bytes,language='en'){
 if(bytes<1024)return bytes+' bytes';
 const unit=bytes<1024**2?'KiB':bytes<1024**3?'MiB':'GiB',divisor=unit==='KiB'?1024:unit==='MiB'?1024**2:1024**3;
 return (bytes/divisor).toLocaleString(language==='pt'?'pt-PT':'en-GB',{maximumFractionDigits:2})+' '+unit;
}

export async function renderDrive({prepared,root,language='en',onError=()=>{}}){
 const doc=root.ownerDocument,t=(pt,en)=>language==='pt'?pt:en;
 let activeUrl=null,generation=0,disposed=false,activeMedia=null,activePdf=null,selected=null,filter='all';
 root.replaceChildren();
 root.className='drive-explorer';root.closest('main')?.classList.add('file-workspace');
 root.setAttribute('aria-label',t('Explorador de ficheiros','File explorer'));
 function el(tag,text,className){const item=doc.createElement(tag);if(text!==undefined)item.textContent=text;if(className)item.className=className;return item;}
 function button(label,handler,className){const item=el('button',label,className);item.type='button';item.onclick=handler;return item;}
 function icon(kind){
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');svg.setAttribute('aria-hidden','true');
  const paths={image:'M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15 8h.01',video:'M3 5h13v14H3z M16 10l5-3v10l-5-3 M8 9l4 3-4 3z',audio:'M9 18V5l11-2v13 M9 8l11-2 M9 18c0 3-6 3-6 0s6-3 6 0 M20 16c0 3-6 3-6 0s6-3 6 0',text:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6',other:'M5 3h10l4 4v14H5z M14 3v5h5',folder:'M3 7h7l2-3h9v16H3z M3 7V4h7l2 3'};
  const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',paths[kind]||paths.other);path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');svg.append(path);return svg;
 }
 const kindLabel=kind=>({image:t('Imagens','Images'),video:t('Vídeos','Videos'),audio:t('Áudio','Audio'),text:t('Texto','Text'),pdf:'PDF',other:t('Outros','Other')})[kind];
 function resetPreview(){
  generation++;
  activePdf?.dispose();activePdf=null;
  if(activeMedia){if(activeMedia.tagName==='VIDEO'||activeMedia.tagName==='AUDIO'){activeMedia.pause();activeMedia.removeAttribute('src');activeMedia.load();}activeMedia=null;}
  if(activeUrl){URL.revokeObjectURL(activeUrl);activeUrl=null;}
  preview.replaceChildren();
 }
 function download(blob,name){const url=URL.createObjectURL(new Blob([blob],{type:'application/octet-stream'})),link=el('a');link.href=url;link.download=name.split('/').at(-1);link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 const headerActions=el('div',undefined,'drive-header-actions'),theme=button('',()=>{doc.documentElement.dataset.theme=doc.documentElement.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('cellcloud-concept-theme',JSON.stringify(doc.documentElement.dataset.theme));}catch{}updateThemeLabel();},'drive-theme');
 function updateThemeLabel(){theme.textContent=doc.documentElement.dataset.theme==='light'?t('Tema escuro','Dark theme'):t('Tema claro','Light theme');}
 try{const saved=JSON.parse(localStorage.getItem('cellcloud-concept-theme')||'null');if(['dark','light'].includes(saved))doc.documentElement.dataset.theme=saved;}catch{}updateThemeLabel();headerActions.append(theme);
 if(prepared.archive)headerActions.append(button(t('Descarregar ZIP original','Download original ZIP'),()=>download(prepared.archive,prepared.record.manifest.files[0].name),'drive-original'));
 headerActions.setAttribute('aria-label',t('Opções do explorador','Explorer options'));
 (doc.getElementById('viewer-actions')||root).replaceChildren(headerActions);
 if(prepared.archiveError)root.append(el('p',t('ZIP original verificado. Este arquivo só está disponível para descarregar. Motivo: ','Original ZIP verified. This archive is available for download only. Reason: ')+prepared.archiveError,'drive-note'));
 else if(prepared.web)root.append(el('p',t('Este explorador apresenta os ficheiros da app sem executar o seu código.','This explorer shows app files without executing their code.'),'drive-note'));
 const shell=el('div',undefined,'drive-shell'),browser=el('div',undefined,'drive-browser');browser.setAttribute('role','region');browser.setAttribute('aria-label',t('Lista de ficheiros','File list'));
 const total=prepared.catalog.reduce((sum,entry)=>sum+entry.length,0),count=el('span',prepared.catalog.length+' '+t(prepared.catalog.length===1?'ficheiro':'ficheiros',prepared.catalog.length===1?'file':'files')+' · '+formatFileSize(total,language),'drive-count');browser.append(count);
 const searchLabel=el('label',t('Procurar ficheiro','Find a file'),'drive-search'),search=el('input');search.type='search';search.placeholder=t('Nome ou pasta…','Name or folder…');searchLabel.append(search);browser.append(searchLabel);
 const filters=el('div',undefined,'drive-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label',t('Filtrar por tipo','Filter by type'));browser.append(filters);
 const list=el('div',undefined,'drive-files');browser.append(list);
 const preview=el('section',undefined,'drive-preview');preview.setAttribute('aria-label',t('Pré-visualização do ficheiro','File preview'));preview.tabIndex=-1;shell.append(browser,preview);root.append(shell);
 const rows=[];
 const filterButtons=[];
 function applyFilter(){const query=search.value.toLocaleLowerCase();let count=0;for(const item of rows){item.row.hidden=!(filter==='all'||(previewKind(item.entry.name)||'other')===filter)||!item.entry.name.toLocaleLowerCase().includes(query);if(!item.row.hidden)count++;}empty.hidden=count>0;for(const item of filterButtons)item.button.setAttribute('aria-pressed',String(item.kind===filter));}
 for(const kind of ['all',...new Set(prepared.catalog.map(entry=>previewKind(entry.name)||'other'))]){const control=button(kind==='all'?t('Todos','All'):kindLabel(kind),()=>{filter=kind;applyFilter();},'drive-filter');filterButtons.push({kind,button:control});filters.append(control);control.setAttribute('aria-pressed',String(kind==='all'));}
 function emptyPreview(){
  selected=null;resetPreview();root.classList.remove('drive-selection-open','drive-expanded');for(const row of rows){row.select.setAttribute('aria-pressed','false');row.row.classList.remove('is-selected');}
  const placeholder=el('div',undefined,'drive-placeholder');placeholder.append(icon('folder'),el('h3',t('O teu conteúdo, à vista.','Your content, in view.')),el('p',t('Escolhe um ficheiro na lista para o abrir aqui. Imagens, vídeos, áudio e notas têm pré-visualização.','Choose a file from the list to open it here. Images, videos, audio and notes support preview.')));preview.append(placeholder);
 }
 async function show(entry){
  resetPreview();selected=entry;const selection=generation,kind=previewKind(entry.name),base=entry.name.split('/').at(-1);
  root.classList.add('drive-selection-open');
  preview.focus({preventScroll:true});
  const back=button('← '+t('Voltar aos ficheiros','Back to files'),()=>{const prior=rows.find(row=>row.entry===selected);emptyPreview();prior?.select.focus();},'drive-back');preview.append(back);
  const title=el('header',undefined,'drive-preview-heading'),label=el('div');label.append(el('span',kindLabel(kind||'other')+' · '+formatFileSize(entry.length,language),'drive-eyebrow'),el('h3',base));if(base!==entry.name)label.append(el('span',entry.name.slice(0,-base.length),'drive-folder'));
  const actions=el('div',undefined,'drive-preview-actions'),save=button(t('Descarregar','Download'),async()=>{save.disabled=true;try{const blob=await resourceBlob(prepared,entry);if(!disposed)download(blob,entry.name);}catch(error){if(!disposed)onError(error);}finally{save.disabled=false;}},'drive-download');save.setAttribute('aria-label',t('Descarregar ','Download ')+entry.name);
  const expand=button(root.classList.contains('drive-expanded')?t('Reduzir','Reduce'):t('Ampliar','Expand'),()=>{const expanded=root.classList.toggle('drive-expanded');expand.setAttribute('aria-pressed',String(expanded));expand.textContent=expanded?t('Reduzir','Reduce'):t('Ampliar','Expand');},'drive-expand');expand.setAttribute('aria-pressed',String(root.classList.contains('drive-expanded')));actions.append(expand,save);title.append(label,actions);preview.append(title);
  const info=el('p',kind?t('A preparar pré-visualização…','Preparing preview…'):t('Este formato está disponível para descarregar.','This format is available to download.'),'drive-preview-status');info.setAttribute('role','status');preview.append(info);
  for(const row of rows){row.select.setAttribute('aria-pressed',String(row.entry===entry));row.row.classList.toggle('is-selected',row.entry===entry);}
  if(!kind){const placeholder=el('div',undefined,'drive-placeholder');placeholder.append(icon('other'),el('h3',t('Original pronto para descarregar','Original ready to download')),el('p',t('Não executamos nem incorporamos este tipo de ficheiro na pré-visualização. Usa Descarregar para o abrir no teu dispositivo.','We do not run or embed this file type in the preview. Use Download to open it on your device.')));preview.append(placeholder);return;}
  try{
   if(kind==='pdf'&&entry.length>PDF_PREVIEW_BYTES){info.textContent=t('Pré-visualização de PDF até 32 MiB. Descarrega o original para abrir este ficheiro.','PDF preview supports up to 32 MiB. Download the original to open this file.');return;}
   const blob=await resourceBlob(prepared,entry);if(disposed||selection!==generation)return;
   if(kind==='pdf'){
    info.textContent=t('O PDF é apresentado localmente, sem executar scripts ou abrir ligações.','The PDF is displayed locally without running scripts or opening links.');
    const container=el('div',undefined,'drive-pdf');preview.append(container);activePdf=createPdfPreview({blob,root:container,language,isCurrent:()=>!disposed&&selection===generation});await activePdf.ready;return;
   }
   if(kind==='text'){
    const content=await readTextPreview(blob);if(disposed||selection!==generation)return;
    // Plain text only: Markdown/JSON and HTML-looking notes never become markup.
    const text=el('pre',content.text,'drive-text');text.tabIndex=0;preview.append(text);
    info.textContent=content.truncated?t('A mostrar os primeiros 256 KiB. Descarrega o original para ler o ficheiro completo.','Showing the first 256 KiB. Download the original to read the complete file.'):t('Texto verificado','Verified text')+' · '+formatFileSize(entry.length,language);
    return;
   }
   const media=el(kind==='image'?'img':kind);activeUrl=URL.createObjectURL(blob);activeMedia=media;
   if(kind==='image'){media.alt=entry.name;media.onload=()=>{if(selection===generation)info.textContent=t('Imagem verificada','Verified image')+' · '+formatFileSize(entry.length,language);};}
   else {media.controls=true;media.preload='metadata';if(kind==='video')media.playsInline=true;media.onloadedmetadata=()=>{if(selection===generation)info.textContent=t('Usa os controlos para reproduzir e avançar.','Use the controls to play and seek.')+' · '+formatFileSize(entry.length,language);};}
   media.onerror=()=>{if(!disposed&&selection===generation)info.textContent=kind==='image'?t('O navegador não conseguiu abrir esta imagem. Podes descarregar o original.','Your browser could not open this image. You can download the original.'):t('O navegador não conseguiu reproduzir este formato ou codec. Podes descarregar o original e abri-lo num leitor compatível.','Your browser could not play this format or codec. Download the original and use a compatible player.');};
   media.src=activeUrl;preview.append(media);
  }catch(error){if(!disposed&&selection===generation){if(error.message==='VIEWER_TEXT_ENCODING_UNSUPPORTED')info.textContent=t('Este texto não está num formato UTF-8 compatível. Podes descarregar o original.','This text is not in a supported UTF-8 format. You can download the original.');else{info.textContent=t('Não foi possível verificar a pré-visualização.','Could not verify the preview.');onError(error);}}}
 }
 for(const entry of prepared.catalog){
  const row=el('article',undefined,'drive-file'),kind=previewKind(entry.name),select=button('',()=>void show(entry),'drive-file-select'),badge=el('span',undefined,'drive-file-icon');badge.append(icon(kind));
  const meta=el('span',undefined,'drive-file-meta');meta.append(el('strong',entry.name.split('/').at(-1)),el('span',formatFileSize(entry.length,language)+' · '+(entry.name.includes('/')?entry.name.slice(0,entry.name.lastIndexOf('/')):kindLabel(kind||'other'))));
  select.setAttribute('aria-label',t('Abrir ','Open ')+entry.name);select.setAttribute('aria-pressed','false');select.title=entry.name;select.append(badge,meta);row.append(select);list.append(row);rows.push({entry,row,select});
 }
 const empty=el('p',t('Nenhum ficheiro encontrado.','No matching files.'),'drive-empty');empty.hidden=true;empty.setAttribute('role','status');list.append(empty);
 search.oninput=applyFilter;emptyPreview();
 // An isolated image/movie should open as a preview without an extra click.
 if(prepared.catalog.length===1&&previewKind(prepared.catalog[0].name))await show(prepared.catalog[0]);
 return {dispose(){disposed=true;resetPreview();headerActions.remove();root.classList.remove('drive-selection-open','drive-expanded');}};
}
