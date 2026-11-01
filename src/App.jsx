import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { uiReact as React } from './ui-language.jsx';
import {CheckCircle2, RefreshCw, Upload, FileCode} from 'lucide-react';
import { PROTOCOL_CONFIG } from './config/protocol';
import { request, publish, inspectUpload, setAccessToken } from './service';
import { Publications } from './Publications';
import {WalletPanel} from './WalletPanel';
import {TIER_LIMITS, PILOT_UPLOAD_LIMIT, tierAfterUpload, uploadValidation} from './upload-policy';

export default function App({page,openRequest,onService,onWallet}) {
  const activeTab=page;
  const [selectedTier, setSelectedTier] = useState('STANDARD');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [tierNotice,setTierNotice]=useState('');
  const [checkedSize,setCheckedSize]=useState(0),[inspection,setInspection]=useState('idle');
  const inspecting=inspection==='pending';
  const [isProcessing, setIsProcessing] = useState(false);
  const [sliceProgress, setSliceProgress] = useState(0);
  const [deployment, setDeployment] = useState(null);
  const [service, setService] = useState(null);
  const [error, setError] = useState('');
  const [serviceError, setServiceError] = useState('');
  const [privateAccess, setPrivateAccess] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const processingRef=useRef(false);
  async function refresh(signal){try{const data=await request('status',null,signal);setService(data);onService(data);setServiceError('');setPrivateAccess(false);}catch(e){if(e.name==='AbortError')return;setService(null);onService(null);setServiceError(e.message);setPrivateAccess(e.status===401);}}
  useEffect(()=>{const controller=new AbortController();refresh(controller.signal);return()=>controller.abort();},[]);
  useEffect(()=>{const reload=()=>refresh();window.addEventListener('cellcloud:refresh',reload);return()=>window.removeEventListener('cellcloud:refresh',reload);},[]);
  const online=service?.nodes.filter(n=>n.online).length||0;

  const pricing = {
    MICRO: { name: 'Micro App', price: PROTOCOL_CONFIG.PRICING_TIERS.MICRO, size: 'Até 5 MB', desc: 'Ideal para landing pages e micro-sites estáticos.' },
    STANDARD: { name: 'Standard (Base)', price: PROTOCOL_CONFIG.PRICING_TIERS.STANDARD, size: 'Até 50 MB', desc: 'Para PWAs e aplicações estáticas com vários recursos.' },
    HEAVY: { name: 'Heavy App', price: PROTOCOL_CONFIG.PRICING_TIERS.HEAVY, size: 'Até 500 MB', desc: 'Para dApps pesadas, e-commerces e galerias HD.' },
    UPDATE: { name: 'Updates / Fixes', price: PROTOCOL_CONFIG.PRICING_TIERS.UPDATE, size: 'Até 50 MB neste piloto', desc: 'Taxa prevista. Pagamento indisponível até existir autorização de propriedade da aplicação.' }
  };

  const currentPrice = pricing[selectedTier].price;
  const founderFee = (currentPrice * PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE).toFixed(2);
  const p2pFee = (currentPrice * PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE).toFixed(2);
  const validation=uploadedFile?uploadValidation(checkedSize,selectedTier,service?.limits?.maxUploadBytes):null;

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value='';
    if (file) {
      function selectForSize(bytes){const nextTier=tierAfterUpload(selectedTier,bytes);setSelectedTier(nextTier);setTierNotice(`Escalão selecionado: ${nextTier} · ${pricing[nextTier].price} KAS previstos. Tamanho considerado: ${(bytes/1048576).toFixed(2)} MiB.`);}
      setCheckedSize(file.size);selectForSize(file.size);setInspection('ready');
      setUploadedFile(file);
      setDeployment(null);setError('');
      if(/\.zip$/i.test(file.name)&&file.size<=PILOT_UPLOAD_LIMIT){
        setInspection('pending');
        try{const result=await inspectUpload(file);if(!Number.isSafeInteger(result.sizeBytes)||result.sizeBytes<file.size)throw Error('Tamanho inválido na inspeção do ZIP.');setCheckedSize(result.sizeBytes);selectForSize(result.sizeBytes);setInspection('ready');}
        catch(error){setInspection('failed');setError('Não foi possível validar o ZIP: '+error.message);}
      }
    }
  };

  const handleProcessAndDeploy = async () => {
    if (!uploadedFile || processingRef.current) return;
    if(inspection!=='ready'||uploadValidation(checkedSize,selectedTier,service?.limits?.maxUploadBytes).blocked){setError('O tamanho do ficheiro ou ZIP ainda não foi validado para este escalão. Consulta os avisos.');return;}
    processingRef.current=true;
    setIsProcessing(true);
    setSliceProgress(0);setError('');setDeployment(null);
    try{const result=await publish(uploadedFile,selectedTier,setSliceProgress);setDeployment(result);await refresh();}
    catch(e){setError(e.message);await refresh();}
    finally{setIsProcessing(false);processingRef.current=false;}
  };

  return <>
    {createPortal(<div className="operations"><div className="service-banner" role="status">
      <span>{service ? `Armazenamento ligado · ${online}/${service.nodes.length} nós online` : serviceError||'A contactar armazenamento…'}</span>
      <button onClick={()=>refresh()} type="button">Atualizar ligação</button>
      {privateAccess&&<form onSubmit={e=>{e.preventDefault();setAccessToken(accessCode);setAccessCode('');refresh();}}><label>Acesso ao serviço <input type="password" value={accessCode} onChange={e=>setAccessCode(e.target.value)} autoComplete="off" required /></label><button type="submit">Ligar</button></form>}
    </div></div>,document.getElementById('operations-status'))}
    {createPortal(<div className="operations"><WalletPanel visible={page==='wallet'} openRequest={openRequest} service={service} tier={selectedTier} onWallet={onWallet}/></div>,document.getElementById('operations-wallet'))}
    {createPortal(<div className="operations">        {/* DEPLOY TAB */}
        {activeTab === 'deploy' && (
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 space-y-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Upload className="w-5 h-5 text-cyan-400" /> Fatiação & Deploy da App
              </h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {Object.keys(pricing).map((tierKey) => (
                  <button
                    key={tierKey}
                    disabled={isProcessing||inspecting} onClick={() => {setSelectedTier(tierKey);setTierNotice('');}}
                    className={`p-3 rounded-xl border text-left transition ${
                      selectedTier === tierKey 
                        ? 'border-cyan-500 bg-cyan-500/10 text-white' 
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold text-sm">{pricing[tierKey].name}</div>
                    <div className="text-xs text-cyan-400 font-mono mt-1">{pricing[tierKey].price} KAS</div>
                  </button>
                ))}
              </div>

              <div className="border-2 border-dashed border-slate-800 hover:border-cyan-500/50 rounded-2xl p-8 text-center space-y-3 bg-slate-950/50 transition">
                <FileCode className="w-10 h-10 text-slate-500 mx-auto" />
                <div className="text-sm text-slate-300">Carrega a tua PWA/App em ficheiro <strong>.ZIP</strong> ou <strong>index.html</strong></div>
                <input type="file" onChange={handleFileUpload} accept=".html,.htm,.zip" disabled={isProcessing||inspecting} id="file-input" className="file-picker" aria-label="Selecionar ficheiro HTML ou ZIP" />
                <label htmlFor="file-input" className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs cursor-pointer transition">
                  Selecionar Ficheiro
                </label>
                {uploadedFile && (
                  <div className="text-xs text-emerald-400 font-mono pt-2">
                    Ficheiro selecionado: {uploadedFile.name} ({(uploadedFile.size / 1024 / 1024).toFixed(2)} MiB · {uploadedFile.size.toLocaleString('pt-PT')} bytes)
                  </div>
                )}
              </div>

              {inspecting&&<p role="status">A validar o conteúdo e o tamanho descomprimido do ZIP…</p>}
              {tierNotice&&!inspecting&&<p role="status" className="text-sm text-cyan-400">{tierNotice}</p>}
              {uploadedFile&&checkedSize>uploadedFile.size&&<p className="text-sm text-slate-400">Tamanho descomprimido considerado: {(checkedSize/1048576).toFixed(2)} MiB.</p>}
              {validation?.blocked&&<div role="alert" className="operation-error space-y-2">
                {validation.excessBytes>0&&<p>O ficheiro excede o escalão {selectedTier} ({TIER_LIMITS[selectedTier]/1048576} MiB) em {(validation.excessBytes/1048576).toFixed(2)} MiB ({validation.excessBytes.toLocaleString('pt-PT')} bytes).</p>}
                {!validation.recommended&&<p>O ficheiro ultrapassa o máximo Heavy de 500 MiB. Reduz o tamanho antes de publicar.</p>}
                {validation.excessBytes>0&&validation.recommended&&selectedTier!==validation.recommended&&<button type="button" disabled={isProcessing} onClick={()=>{setSelectedTier(validation.recommended);setTierNotice('Escalão recomendado selecionado.');setError('');}}>Mudar para {validation.recommended} · {pricing[validation.recommended].price} KAS</button>}
                {validation.transportExceeded&&<p>O serviço local aceita até {validation.operationalLimit/1048576} MiB por upload. Heavy prevê até 500 MiB, mas esse envio ainda não está disponível neste piloto.</p>}
              </div>}

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Preço previsto (sem cobrança neste teste):</span>
                  <span className="text-white font-bold">{currentPrice} KAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Recompensa Nós P2P (95%):</span>
                  <span className="text-emerald-400">{p2pFee} KAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Comissão Protocolo (5%):</span>
                  <span className="text-cyan-400">{founderFee} KAS</span>
                </div>
              </div>

              <button
                onClick={handleProcessAndDeploy}
                disabled={!uploadedFile || inspection!=='ready' || validation?.blocked || isProcessing || !service || online<6}
                className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 text-slate-950 font-bold rounded-xl transition flex justify-center items-center gap-2"
              >
                {isProcessing ? <><RefreshCw className="w-5 h-5 animate-spin" /> A publicar e verificar…</> : 'Publicar e verificar app'}
              </button>

              {isProcessing && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>{sliceProgress<100?'A carregar ficheiro…':'Ficheiro enviado. A criar células, distribuir e verificar…'}</span>
                    <span>{sliceProgress<100?sliceProgress+'%':''}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-500 transition-all duration-300" style={{ width: `${sliceProgress}%` }}></div>
                  </div>
                </div>
              )}

              {error&&<p role="alert" className="operation-error">{error}</p>}
              <p className="text-xs text-slate-400">HTML ou ZIP com index.html na raiz. Esta fase aceita até 50 MiB por upload (Micro: 5 MiB). São necessários os seis nós online para uma nova publicação.</p>
              {deployment && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" /> App guardada e reconstrução verificada!
                  </div>
                  <p className="text-xs text-slate-400">Publicação de teste nos nós de armazenamento. Não foi assinada ou enviada uma transação Kaspa e não houve cobrança.</p>
                  <div className="text-xs font-mono text-slate-300 break-all bg-slate-950 p-2 rounded border border-slate-800">
                    <strong>SHA-256 do manifesto:</strong> {deployment.id}
                  </div>
                  <div className="text-xs text-slate-400">
                    <a className="app-link" href={deployment.url} target="_blank" rel="noopener noreferrer">Abrir app reconstruída →</a>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

</div>,document.getElementById('operations-deploy'))}
    {createPortal(<div className="operations"><Publications service={service} refresh={refresh} showDeployments={false}/></div>,document.getElementById('operations-apps'))}
  </>;
}
