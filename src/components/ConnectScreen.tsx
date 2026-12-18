import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react';
import { connect } from '../connection';
import { getCharacterAvatarPath } from '../data/companionData';

export function ConnectScreen({onReady}: {onReady: () => void}) {
  const [url, setUrl] = useState('');
  const [model, setModel] = useState('');
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await connect(url, model, key);
      setKey('');
      onReady();
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接失败，请重试');
    } finally { setBusy(false); }
  }
  const field = 'w-full rounded-2xl border border-[#e8d7c9] bg-white px-4 py-3 text-base outline-none focus:border-[#c45d49] focus:ring-3 focus:ring-[#ffe7dc] placeholder:text-[#a19388]';
  return <main className="min-h-dvh grid place-items-center overflow-y-auto px-5 py-7 bg-[radial-gradient(ellipse_at_top,#ffdfcc,#fff7ed_48%,#f7f1e6)] text-[#503830]">
    <section className="w-full max-w-[440px]">
      <header className="text-center mb-5">
        <div className="flex justify-center items-end -space-x-3" aria-hidden="true">
          <img className="size-20 -rotate-6" src={getCharacterAvatarPath('female')} alt="" />
          <img className="size-20 rotate-6" src={getCharacterAvatarPath('male')} alt="" />
        </div>
        <h1 className="font-serif text-3xl font-bold tracking-[.16em] mt-2">心语小筑</h1>
        <p className="mt-2 text-sm text-[#826252]">连接你自己的模型，和小暖、小屿聊聊天。</p>
      </header>
      <form onSubmit={submit} autoComplete="off" className="rounded-[28px] border border-white bg-[#fffdfa] p-5 sm:p-7 shadow-[0_12px_48px_#81402012]">
        <fieldset disabled={busy} className="space-y-4 min-w-0">
          <label className="block text-sm font-semibold space-y-1.5">接口地址 · Base URL
            <input required type="url" className={field} placeholder="https://example.com/v1" autoCapitalize="none" spellCheck={false} value={url} onChange={e=>{setUrl(e.target.value); setKey(''); setError('');}} />
          </label>
          <label className="block text-sm font-semibold space-y-1.5">模型 ID
            <input required className={field} placeholder="填写服务商提供的模型名称" autoCapitalize="none" spellCheck={false} value={model} onChange={e=>setModel(e.target.value)} />
          </label>
          <div>
            <label htmlFor="key" className="text-sm font-semibold">API Key</label>
            <div className="relative mt-1.5">
              <input id="key" required className={field+' pr-12'} type={show?'text':'password'} value={key} onChange={e=>setKey(e.target.value)} placeholder="粘贴你的密钥" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              <button type="button" aria-label={show?'隐藏密钥':'显示密钥'} className="absolute right-0 top-0 p-3.5 cursor-pointer" onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button>
            </div>
          </div>
          <p className="text-xs leading-5 text-[#775d50]">请核对服务商域名。测试将发送「请只回复 OK」，可能产生少量费用。更换模型后，后续对话可能携带本机历史。</p>
          {error && <p role="alert" className="text-sm text-[#ab3923]">{error}</p>}
          <button disabled={busy} className="flex justify-center items-center gap-2 bg-[#b64b36] text-white font-bold rounded-2xl w-full p-3.5 hover:bg-[#973b29] disabled:opacity-70 cursor-pointer">
            {busy?<><LoaderCircle size={18} className="animate-spin"/>正在调用模型…</>:<>测试连接并进入<ArrowRight size={18}/></>}
          </button>
        </fieldset>
      </form>
      <p className="flex justify-center gap-1.5 items-center text-xs text-[#716150] mt-5"><ShieldCheck size={16}/>密钥仅在当前页面使用，刷新或断开后需重新输入。</p>
    </section>
  </main>;
}
