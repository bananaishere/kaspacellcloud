import React,{createContext,useContext} from 'react';
export const LanguageContext=createContext('pt');
import {translate} from './ui-translations.js';
// Translate text at render time, keeping React in control of the DOM. Native
// event handlers, refs, form values, signatures, addresses and IDs pass through.
function LocalizedElement({tag,elementProps,content}){
  const language=useContext(LanguageContext),props={...elementProps};
  for(const name of ['aria-label','title','placeholder'])if(typeof props[name]==='string')props[name]=translate(props[name],language);
  return React.createElement(tag,props,...content.map(value=>translate(value,language)));
}
export const uiReact={...React,createElement(tag,props,...children){
  if(typeof tag!=='string'&&tag!==React.Fragment)return React.createElement(tag,props,...children);
  return React.createElement(LocalizedElement,{key:props?.key,tag,elementProps:props,content:children});
}};
