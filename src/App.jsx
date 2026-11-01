import React, { useEffect, useState, useRef } from 'react';
import { 
  Cloud, HardDrive, ShieldCheck, Zap, Server, Database, 
  ArrowRight, CheckCircle2, Lock, Cpu, Globe, RefreshCw, 
  Upload, FileCode, Layers, DollarSign, Wallet
} from 'lucide-react';
import { PROTOCOL_CONFIG } from './config/protocol';
import { request, publish, inspectUpload, setAccessToken } from './service';
import { Publications } from './Publications';
import {WalletPanel} from './WalletPanel';
import {TIER_LIMITS, PILOT_UPLOAD_LIMIT, tierAfterUpload, uploadValidation} from './upload-policy';

export default function App() {
  const [activeTab, setActiveTab] = useState('landing');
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
  const [walletSummary,setWalletSummary]=useState(null);
  const [walletOpenRequest,setWalletOpenRequest]=useState(0);
  const [accessCode, setAccessCode] = useState('');
  const processingRef=useRef(false);
  async function refresh(signal){try{const data=await request('status',null,signal);setService(data);setServiceError('');setPrivateAccess(false);}catch(e){if(e.name==='AbortError')return;setService(null);setServiceError(e.message);setPrivateAccess(e.status===401);}}
  useEffect(()=>{const controller=new AbortController();refresh(controller.signal);return()=>controller.abort();},[]);
  const online=service?.nodes.filter(n=>n.online).length||0;

  const pricing = {
    MICRO: { name: 'Micro App', price: PROTOCOL_CONFIG.PRICING_TIERS.MICRO, size: 'Até 5 MB', desc: 'Ideal para landing pages e micro-sites estáticos.' },
    STANDARD: { name: 'Standard (Base)', price: PROTOCOL_CONFIG.PRICING_TIERS.STANDARD, size: 'Até 50 MB', desc: 'Perfeito para PWAs complexas como KasRegister.' },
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <button className="brand-home" aria-label="Kaspa CellCloud — início" onClick={() => setActiveTab('landing')}>
            <img className="brand-logo" src="/brand/cellcloud-transparent-no-tagline.png" alt="Kaspa CellCloud" width="1679" height="937" />
          </button>

          <nav className="hidden md:flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-sm">
            <button onClick={() => setActiveTab('landing')} className={`px-4 py-1.5 rounded-lg transition ${activeTab === 'landing' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'}`}>
              Início
            </button>
            <button onClick={() => setActiveTab('deploy')} className={`px-4 py-1.5 rounded-lg transition ${activeTab === 'deploy' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'}`}>
              Deploy App
            </button>
            <button onClick={() => setActiveTab('pricing')} className={`px-4 py-1.5 rounded-lg transition ${activeTab === 'pricing' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'}`}>
              Preços
            </button>
            <button onClick={() => {setActiveTab('nodes');refresh();}} className={`px-4 py-1.5 rounded-lg transition ${activeTab === 'nodes' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'}`}>
              Nós P2P
            </button>
          </nav>

          <button onClick={()=>{setActiveTab('wallet');setWalletOpenRequest(n=>n+1);}} className="flex items-center gap-2 px-4 py-2 text-xs font-mono text-cyan-400" title="Escolher ou voltar a ligar KasWare/Kastle; sem envio de pagamentos.">
            <Wallet className="w-4 h-4" />
            {walletSummary?walletSummary.name+' · '+walletSummary.network:'Ligar carteira'}
          </button>
        </div>
      </header>
      <div className="service-banner" role="status">
        <span>{service ? `Armazenamento ligado · ${online}/${service.nodes.length} nós online · ${service.mode==='LOCAL'?'rede local':'piloto privado'}` : serviceError||'A contactar armazenamento…'}</span>
        <button onClick={()=>refresh()} type="button">Atualizar ligação</button>
        {privateAccess&&<form onSubmit={e=>{e.preventDefault();setAccessToken(accessCode);setAccessCode('');refresh();}}><label>Acesso ao serviço <input type="password" value={accessCode} onChange={e=>setAccessCode(e.target.value)} autoComplete="off" required /></label><button type="submit">Ligar</button></form>}
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div hidden={activeTab!=='wallet'}><WalletPanel visible={activeTab==='wallet'} openRequest={walletOpenRequest} service={service} tier={selectedTier} onWallet={setWalletSummary}/></div>
        
        {/* LANDING TAB */}
        {activeTab === 'landing' && (
          <div className="space-y-16">
            <div className="text-center space-y-6 max-w-3xl mx-auto pt-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono">
                <Zap className="w-3.5 h-3.5" />
                <span>Piloto de armazenamento verificável</span>
              </div>
              <h2 className="text-4xl md:text-6xl font-black text-white tracking-tight leading-tight">
                Alojamento Web3 em <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-teal-200">Células P2P</span>
              </h2>
              <p className="text-slate-400 text-lg">
                Publica a tua aplicação em células de 128 KiB com redundância Reed–Solomon. Recupera e verifica cada ficheiro através dos nós de armazenamento.
              </p>
              <div className="flex flex-wrap justify-center gap-4 pt-4">
                <button onClick={() => setActiveTab('deploy')} className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-6 py-3 rounded-xl flex items-center gap-2 transition">
                  Fazer Deploy Agora <ArrowRight className="w-4 h-4" />
                </button>
                <button onClick={() => setActiveTab('pricing')} className="border border-slate-700 hover:border-slate-500 px-6 py-3 rounded-xl font-medium transition">
                  Ver Planos e Taxas
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <Layers className="w-8 h-8 text-cyan-400" />
                <h3 className="font-bold text-lg text-white">Células de 128 KB</h3>
                <p className="text-sm text-slate-400">10 células de dados e 20 de paridade por grupo. Nesta distribuição, a aplicação continua acessível com quatro dos seis nós desligados.</p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <Lock className="w-8 h-8 text-cyan-400" />
                <h3 className="font-bold text-lg text-white">Integridade verificável</h3>
                <p className="text-sm text-slate-400">Raízes Merkle e SHA-256 validam o conteúdo reconstruído. O registo na Kaspa L1 será integrado numa fase seguinte.</p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <DollarSign className="w-8 h-8 text-cyan-400" />
                <h3 className="font-bold text-lg text-white">Monetização 95% / 5%</h3>
                <p className="text-sm text-slate-400">Modelo previsto: 95% para os nós e 5% para a tesouraria. Os testes atuais não cobram KAS nem distribuem recompensas.</p>
              </div>
            </div>
          </div>
        )}

        {/* DEPLOY TAB */}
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
            <Publications service={service} refresh={refresh} />
          </div>
        )}

        {/* PRICING TAB */}
        {activeTab === 'pricing' && (
          <div className="space-y-8 max-w-4xl mx-auto">
            <div className="text-center space-y-2">
              <h3 className="text-3xl font-black text-white">Tabela Oficial de Preços</h3>
              <p className="text-slate-400 text-sm">Preços previstos. A integração de pagamentos Kaspa ainda não está ativa.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {Object.keys(pricing).map((key) => (
                <div key={key} className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-lg text-white">{pricing[key].name}</h4>
                      <span className="text-xs text-slate-400 font-mono">{pricing[key].size}</span>
                    </div>
                    <div className="text-2xl font-black text-cyan-400 font-mono">{pricing[key].price} KAS</div>
                  </div>
                  <p className="text-sm text-slate-400">{pricing[key].desc}</p>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 text-xs font-mono space-y-1 text-slate-400">
                    <div className="flex justify-between"><span>Nós Storage (95%):</span> <span className="text-emerald-400">{(pricing[key].price * PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE).toFixed(2)} KAS</span></div>
                    <div className="flex justify-between"><span>Tesouraria (5%):</span> <span className="text-cyan-400">{(pricing[key].price * PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE).toFixed(2)} KAS</span></div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-xs font-mono text-slate-400 space-y-1 break-all">
              <span className="text-cyan-400 font-bold block">Endereço de Tesouraria Integrado:</span>
              {PROTOCOL_CONFIG.TREASURY_WALLET}
            </div>
          </div>
        )}

        {/* NODES TAB */}
        {activeTab === 'nodes' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Server className="w-5 h-5 text-cyan-400" /> Estatísticas dos Nós P2P
              </h3>
              <p className="text-sm text-slate-400">{service?.storageMode==='ENDPOINTS'?'Nós ligados por endpoints autenticados. A independência física depende das máquinas onde forem instalados.':'Estado real do serviço ligado. Neste piloto, os seis processos partilham a mesma máquina; não representam uma rede global.'}</p>
              {service?.maintenance&&<div className="p-4 bg-slate-950 border border-slate-800 text-sm text-slate-400 space-y-2"><p>Reparação automática: {service.maintenance.enabled?'ativa':'desativada'} · {service.maintenance.state}</p><p>{service.maintenance.totals?.shardsRepaired||0} células e {service.maintenance.totals?.manifestsRepaired||0} manifestos reparados desde o arranque.</p><p>Manifestos replicados nos seis nós. Um nó que regressa recebe os fragmentos em falta se houver dados suficientes para os reconstruir.</p></div>}
              
              <div className="grid grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-500">Nós Ativos</div>
                  <div className="text-xl font-bold text-white font-mono">{service?`${online}/${service.nodes.length}`:'—'}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-500">Armazenamento ocupado</div>
                  <div className="text-xl font-bold text-cyan-400 font-mono">{service?(service.nodes.reduce((sum,n)=>sum+n.bytes,0)/1048576).toFixed(2)+' MiB':'—'}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-500">Publicações</div>
                  <div className="text-xl font-bold text-emerald-400 font-mono">{service?.deployments.length??'—'}</div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
