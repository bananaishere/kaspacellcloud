// Human-readable label plus a root-bound suffix. Names are not a global registry.
export function publicationLabel(app){
  if(!app.ownershipVerified||!/^owned-[a-f0-9]{48}$/.test(app.id)||!(/^[a-f0-9]{64}$/.test(app.rootManifestId)))return 'app-'+app.id;
  const slug=String(app.name||'publicacao').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,20).replace(/-+$/,'')||'publicacao';
  return 'app-'+slug+'-'+app.rootManifestId.slice(0,32);
}
export function resolvePublicationHost(apps,host,domain){
  const matches=apps.filter(app=>host===publicationLabel(app)+'.'+domain||host==='app-'+app.id+'.'+domain);
  if(matches.length>1)throw Error('AMBIGUOUS_PUBLICATION_NAME');
  return matches[0];
}
