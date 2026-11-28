import {Upload} from 'lucide-react';
import {useContext,useRef} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {formatBytes} from './storage-usage.js';

export function DeployFilePicker({file,disabled,onFile}){
 const input=useRef(null);
 const english=useContext(LanguageContext)==='en';
 const buttonText=file?(english?'Change file':'Trocar ficheiro'):(english?'Choose file':'Escolher ficheiro');
 return <div className="deploy-file-picker">
  <span>{english?'File or ZIP':'Ficheiro ou ZIP'}</span>
  <input ref={input} type="file" className="file-picker" tabIndex={-1} aria-hidden="true" disabled={disabled} onChange={event=>{
   const selected=event.target.files?.[0];
   event.target.value='';
   if(selected)onFile(selected);
  }}/>
  <div className="deploy-picker-control">
   <button type="button" className="primary" disabled={disabled} onClick={()=>input.current?.click()}>
    <Upload size={16} aria-hidden="true"/>{buttonText}
   </button>
   <span className="deploy-selected-file" role="status">{file?`${file.name} · ${formatBytes(file.size)}`:''}</span>
  </div>
 </div>;
}
