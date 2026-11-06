import {resourceBlob} from './resources.js';

const previews=new Map([
 ...['png','jpg','jpeg','gif','webp','avif','bmp','ico'].map(ext=>[ext,'image']),
 ...['mp4','m4v','webm','ogv'].map(ext=>[ext,'video']),
 ...['mp3','m4a','aac','wav','oga','ogg','flac'].map(ext=>[ext,'audio']),
 ...['txt','md','markdown','json','csv','log','yaml','yml'].map(ext=>[ext,'text'])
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
 let activeUrl=null,generation=0,disposed=false,activeMedia=null;
 root.replaceChildren();
 root.setAttribute('aria-label',t('Explorador de ficheiros','File explorer'));
 function el(tag,text,className){const item=doc.createElement(tag);if(text!==undefined)item.textContent=text;if(className)item.className=className;return item;}
 function button(label,handler,className){const item=el('button',label,className);item.type='button';item.onclick=handler;return item;}
 function resetPreview(){
  generation++;
  if(activeMedia){if(activeMedia.tagName==='VIDEO'||activeMedia.tagName==='AUDIO'){activeMedia.pause();activeMedia.removeAttribute('src');activeMedia.load();}activeMedia=null;}
  if(activeUrl){URL.revokeObjectURL(activeUrl);activeUrl=null;}
  preview.replaceChildren();preview.hidden=true;
 }
 function download(blob,name){const url=URL.createObjectURL(new Blob([blob],{type:'application/octet-stream'})),link=el('a');link.href=url;link.download=name.split('/').at(-1);link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 const header=el('header',undefined,'drive-heading');header.append(el('h2',t('Explorador de ficheiros','File explorer')),el('span',prepared.catalog.length+' '+(prepared.catalog.length===1?t('ficheiro','file'):t('ficheiros','files')),'drive-count'));root.append(header);
 const note=prepared.archiveError?t('ZIP original verificado. Este arquivo só está disponível para descarregar. Motivo: ','Original ZIP verified. This archive is available for download only. Reason: ')+prepared.archiveError:prepared.zip?t('Escolhe um ficheiro para pré-visualizar ou descarregar. O ZIP original mantém-se disponível.','Choose a file to preview or download. The original ZIP is still available.'):t('Conteúdo público verificado. Podes pré-visualizar os formatos compatíveis e descarregar o original.','Verified public content. Preview supported formats or download the original.');
 root.append(el('p',note));
 const preview=el('section',undefined,'drive-preview');preview.hidden=true;preview.setAttribute('aria-label',t('Pré-visualização do ficheiro','File preview'));root.append(preview);
 const searchLabel=el('label',t('Procurar ficheiro','Find a file'),'drive-search'),search=el('input');search.type='search';search.placeholder=t('Nome ou pasta…','Name or folder…');searchLabel.append(search);if(prepared.catalog.length>1)root.append(searchLabel);
 const list=el('div',undefined,'drive-files');root.append(list);
 const rows=[];
 async function show(entry){
  resetPreview();const selection=generation,kind=previewKind(entry.name);if(!kind)return;
  preview.hidden=false;const title=el('div',undefined,'drive-preview-heading'),label=el('h3',entry.name);title.append(label,button(t('Fechar pré-visualização','Close preview'),()=>{resetPreview();for(const row of rows)row.preview?.setAttribute('aria-pressed','false');},'drive-close'));preview.append(title);
  const info=el('p',t('A preparar pré-visualização…','Preparing preview…'));info.setAttribute('role','status');preview.append(info);
  for(const row of rows)row.preview?.setAttribute('aria-pressed',row.entry===entry?'true':'false');
  try{
   const blob=await resourceBlob(prepared,entry);if(disposed||selection!==generation)return;
   if(kind==='text'){
    const content=await readTextPreview(blob);if(disposed||selection!==generation)return;
    // Plain text only: Markdown/JSON and HTML-looking notes never become markup.
    preview.append(el('pre',content.text,'drive-text'));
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
  const row=el('article',undefined,'drive-file'),identity=el('div',undefined,'drive-file-identity'),kind=previewKind(entry.name);
  const icon=el('span',kind==='image'?'IMG':kind==='video'?'VID':kind==='audio'?'AUD':kind==='text'?'TXT':'FILE','drive-file-icon');icon.setAttribute('aria-hidden','true');
  const meta=el('div');meta.append(el('strong',entry.name),el('span',formatFileSize(entry.length,language)));identity.append(icon,meta);
  const actions=el('div',undefined,'drive-file-actions');let previewButton;
  if(kind){previewButton=button(t('Pré-visualizar','Preview'),()=>void show(entry),'drive-preview-button');previewButton.setAttribute('aria-pressed','false');previewButton.setAttribute('aria-label',t('Pré-visualizar ','Preview ')+entry.name);actions.append(previewButton);}
  const save=button(t('Descarregar','Download'),async()=>{save.disabled=true;try{const blob=await resourceBlob(prepared,entry);if(!disposed)download(blob,entry.name);}catch(error){if(!disposed)onError(error);}finally{save.disabled=false;}},'drive-download');save.setAttribute('aria-label',t('Descarregar ','Download ')+entry.name);actions.append(save);row.append(identity,actions);list.append(row);rows.push({entry,row,preview:previewButton});
 }
 const empty=el('p',t('Nenhum ficheiro encontrado.','No matching files.'));empty.hidden=true;list.append(empty);
 search.oninput=()=>{const query=search.value.toLocaleLowerCase();let count=0;for(const item of rows){item.row.hidden=!item.entry.name.toLocaleLowerCase().includes(query);if(!item.row.hidden)count++;}empty.hidden=count>0;};
 if(prepared.archive){const original=button(t('Descarregar ficheiro ZIP original','Download original ZIP'),()=>download(prepared.archive,prepared.record.manifest.files[0].name),'drive-original');root.append(original);}
 // An isolated image/movie should open as a preview without an extra click.
 if(prepared.catalog.length===1&&previewKind(prepared.catalog[0].name))await show(prepared.catalog[0]);
 return {dispose(){disposed=true;resetPreview();}};
}
