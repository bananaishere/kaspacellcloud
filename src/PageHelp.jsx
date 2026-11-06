import {useContext} from 'react';
import {createPortal} from 'react-dom';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PAGE_HELP} from './page-help.js';

export function PageHelpContent({page}){
 const language=useContext(LanguageContext),en=language==='en',content=PAGE_HELP[page]?.[en?'en':'pt'];
 if(!content)return null;
 return <aside className="page-help surface" aria-labelledby={'page-help-title-'+page}>
  <header><span className="page-help-mark" aria-hidden="true">?</span><div><span className="eyebrow">{en?'A guide at every step':'Ajuda em cada passo'}</span><h2 id={'page-help-title-'+page}>{en?'How to use this page':'Como usar esta página'}</h2></div></header>
  <p className="page-help-purpose">{content.purpose}</p>
  <ol>{content.steps.map((step,index)=><li key={index}><span aria-hidden="true">{String(index+1).padStart(2,'0')}</span><p>{step}</p></li>)}</ol>
  <details><summary>{en?'What happens next?':'O que acontece depois?'}</summary><p>{content.next}</p></details>
  <details><summary>{en?'If something goes wrong':'Se algo correr mal'}</summary><p>{content.problem}</p></details>
 </aside>;
}

export function PageHelp({page}){
 const target=document.getElementById('page-help-'+page);
 return target?createPortal(<PageHelpContent key={page} page={page}/>,target):null;
}
