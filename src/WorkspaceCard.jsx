import {ChevronDown} from 'lucide-react';
import React from 'react';

export function WorkspaceCard({icon:Icon,title,description,children,open=false,className=''}){
 return <details className={`node-setup-path workspace-disclosure ${className}`.trim()} open={open}>
  <summary>
   <span className="node-setup-symbol"><Icon size={20} aria-hidden="true"/></span>
   <span><strong>{title}</strong>{description&&<small>{description}</small>}</span>
   <ChevronDown className="node-card-chevron" size={18} aria-hidden="true"/>
  </summary>
  <div className="node-setup-body">{children}</div>
 </details>;
}
