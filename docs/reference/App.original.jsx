import React, { useState } from 'react';
import { 
  Cloud, HardDrive, ShieldCheck, Zap, Server, Database, 
  ArrowRight, CheckCircle2, Lock, Cpu, Globe, RefreshCw, 
  Upload, FileCode, Layers, DollarSign, Wallet
} from 'lucide-react';
import { PROTOCOL_CONFIG } from './config/protocol';

export default function App() {
  const [activeTab, setActiveTab] = useState('landing');
  const [selectedTier, setSelectedTier] = useState('STANDARD');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sliceProgress, setSliceProgress] = useState(0);
  const [generatedMerkle, setGeneratedMerkle] = useState('');
  const [isDeployed, setIsDeployed] = useState(false);
  const [walletConnected, setWalletConnected] = useState(false);

  const pricing = {
    MICRO: { name: 'Micro App', price: PROTOCOL_CONFIG.PRICING_TIERS.MICRO, size: 'Até 5 MB', desc: 'Ideal para landing pages e micro-sites estáticos.' },
    STANDARD: { name: 'Standard (Base)', price: PROTOCOL_CONFIG.PRICING_TIERS.STANDARD, size: 'Até 50 MB', desc: 'Perfeito para PWAs complexas como KasRegister.' },
    HEAVY: { name: 'Heavy App', price: PROTOCOL_CONFIG.PRICING_TIERS.HEAVY, size: 'Até 500 MB', desc: 'Para dApps pesadas, e-commerces e galerias HD.' },
    UPDATE: { name: 'Updates / Fixes', price: PROTOCOL_CONFIG.PRICING_TIERS.UPDATE, size: 'Qualquer tamanho', desc: 'Taxa reduzida para atualização de versão.' }
  };

  const currentPrice = pricing[selectedTier].price;
  const founderFee = (currentPrice * PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE).toFixed(2);
  const p2pFee = (currentPrice * PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE).toFixed(2);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadedFile(file);
      setIsDeployed(false);
      setGeneratedMerkle('');
    }
  };

  const handleProcessAndDeploy = () => {
    if (!uploadedFile) return;
    setIsProcessing(true);
    setSliceProgress(0);

    const interval = setInterval(() => {
      setSliceProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsProcessing(false);
          setIsDeployed(true);
          setGeneratedMerkle('0x' + Array.from({length: 32}, () => Math.floor(Math.random()*16).toString(16)).join(''));
          return 100;
        }
        return prev + 20;
      });
    }, 300);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('landing')}>
            <div className="bg-cyan-500/20 p-2 rounded-lg border border-cyan-500/40 text-cyan-400">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-none text-white tracking-wide">KASPA CELLCLOUD</h1>
              <span className="text-xs text-cyan-400 font-mono">KCC-20 DA Layer</span>
            </div>
          </div>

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
            <button onClick={() => setActiveTab('nodes')} className={`px-4 py-1.5 rounded-lg transition ${activeTab === 'nodes' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'}`}>
              Nós P2P
            </button>
          </nav>

          <button 
            onClick={() => setWalletConnected(!walletConnected)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition border ${
              walletConnected 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-400 font-bold'
            }`}
          >
            <Wallet className="w-4 h-4" />
            {walletConnected ? 'Kaspa Ligada' : 'Ligar Carteira'}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        
        {/* LANDING TAB */}
        {activeTab === 'landing' && (
          <div className="space-y-16">
            <div className="text-center space-y-6 max-w-3xl mx-auto pt-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono">
                <Zap className="w-3.5 h-3.5" />
                <span>A AWS Imutável da Web3 na Kaspa</span>
              </div>
              <h2 className="text-4xl md:text-6xl font-black text-white tracking-tight leading-tight">
                Alojamento Web3 em <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-teal-200">Células P2P</span>
              </h2>
              <p className="text-slate-400 text-lg">
                Fatia a tua aplicação web em blocos de 128 KB com Erasure Coding e distribui na rede P2P da Kaspa. Sem AWS, sem Cloudflare, sem ponto único de falha.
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
                <p className="text-sm text-slate-400">O ficheiro ZIP/HTML é dividido em mini-fragmentos com redundância Reed-Solomon. Podes perder até 33% dos nós e o site continua no ar.</p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <Lock className="w-8 h-8 text-cyan-400" />
                <h3 className="font-bold text-lg text-white">Merkle Root no BlockDAG</h3>
                <p className="text-sm text-slate-400">Apenas a raiz criptográfica de 32 bytes fica registada nos Covenants KCC-20 da Kaspa L1, garantindo custo quase nulo on-chain.</p>
              </div>
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <DollarSign className="w-8 h-8 text-cyan-400" />
                <h3 className="font-bold text-lg text-white">Monetização 97% / 3%</h3>
                <p className="text-sm text-slate-400">97% do valor do deploy financia diretamente os nós de armazenamento da comunidade e 3% sustenta a tesouraria do protocolo.</p>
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
                    onClick={() => setSelectedTier(tierKey)}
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
                <input type="file" onChange={handleFileUpload} className="hidden" id="file-input" />
                <label htmlFor="file-input" className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs cursor-pointer transition">
                  Selecionar Ficheiro
                </label>
                {uploadedFile && (
                  <div className="text-xs text-emerald-400 font-mono pt-2">
                    Ficheiro pronto: {uploadedFile.name} ({(uploadedFile.size / 1024 / 1024).toFixed(2)} MB)
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Custo do Deploy:</span>
                  <span className="text-white font-bold">{currentPrice} KAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Recompensa Nós P2P (97%):</span>
                  <span className="text-emerald-400">{p2pFee} KAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Comissão Protocolo (3%):</span>
                  <span className="text-cyan-400">{founderFee} KAS</span>
                </div>
              </div>

              <button
                onClick={handleProcessAndDeploy}
                disabled={!uploadedFile || isProcessing}
                className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 text-slate-950 font-bold rounded-xl transition flex justify-center items-center gap-2"
              >
                {isProcessing ? <RefreshCw className="w-5 h-5 animate-spin" /> : 'Executar Erasure Coding & Deploy'}
              </button>

              {isProcessing && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>Fatiando em Células de 128 KB...</span>
                    <span>{sliceProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-500 transition-all duration-300" style={{ width: `${sliceProgress}%` }}></div>
                  </div>
                </div>
              )}

              {isDeployed && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" /> App Alojada com Sucesso na Rede Kaspa!
                  </div>
                  <div className="text-xs font-mono text-slate-300 break-all bg-slate-950 p-2 rounded border border-slate-800">
                    <strong>Merkle Root:</strong> {generatedMerkle}
                  </div>
                  <div className="text-xs text-slate-400">
                    O teu site já está acessível através do Gateway HTTP da plataforma.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PRICING TAB */}
        {activeTab === 'pricing' && (
          <div className="space-y-8 max-w-4xl mx-auto">
            <div className="text-center space-y-2">
              <h3 className="text-3xl font-black text-white">Tabela Oficial de Preços</h3>
              <p className="text-slate-400 text-sm">Pagamento transparente e direto na L1 da Kaspa.</p>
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
                    <div className="flex justify-between"><span>Nós Storage (97%):</span> <span className="text-emerald-400">{(pricing[key].price * PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE).toFixed(2)} KAS</span></div>
                    <div className="flex justify-between"><span>Tesouraria (3%):</span> <span className="text-cyan-400">{(pricing[key].price * PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE).toFixed(2)} KAS</span></div>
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
              <p className="text-sm text-slate-400">Renda passiva para quem cede espaço no disco para guardar células de 128 KB.</p>
              
              <div className="grid grid-cols-3 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-500">Nós Ativos</div>
                  <div className="text-xl font-bold text-white font-mono">1,248</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-500">Espaço Livre</div>
                  <div className="text-xl font-bold text-cyan-400 font-mono">42.8 TB</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-xs text-slate-500">Yield P2P Distribuído</div>
                  <div className="text-xl font-bold text-emerald-400 font-mono">184.2K KAS</div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}