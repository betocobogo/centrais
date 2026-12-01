/* supabase-adapter.js — liga a Central de Aprovação ao Supabase.
   A página foi escrita para o ambiente do Claude, que oferece window.claude.use("db" | "user" | "assets" | "downloads").
   Este arquivo oferece a mesma interface usando o Supabase:
   - "db": tabela public.docs (central, collection, id, data) com atualização em tempo real;
   - "user": quem é da equipe (login por link no e-mail) e quem é visitante (cliente, sem login);
   - "assets": upload de imagens e vídeos no bucket de armazenamento (só a equipe);
   - "downloads": baixar o arquivo de exportação da revisão.
   Configuração em config.js: window.CENTRAL_CONFIG = {supabaseUrl, supabaseKey, bucket}. */
(function(){
  const CFG = Object.assign({bucket:"midia"}, window.CENTRAL_CONFIG||{});
  const ok = !!(window.supabase && CFG.supabaseUrl && CFG.supabaseKey);
  const sb = ok ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {auth:{persistSession:true, detectSessionInUrl:true, flowType:"implicit"}}) : null;
  const STORAGE_BASE = ok ? CFG.supabaseUrl.replace(/\/+$/,"")+"/storage/v1/object/public/"+CFG.bucket+"/" : "";

  // Arquivos enviados quando a central ainda estava no Claude ficam na pasta up/ da própria central.
  let LEGACY = {};
  window.CENTRAL_SET_LEGACY = map => { LEGACY = map||{}; };
  window.CENTRAL_BLOB = id => LEGACY[id] || (STORAGE_BASE + id);
  window.CENTRAL_BLOB_ID = src => {
    const s = String(src||"");
    if (STORAGE_BASE && s.startsWith(STORAGE_BASE)) return s.slice(STORAGE_BASE.length);
    for (const k in LEGACY) if (LEGACY[k]===s) return k;
    return null;
  };

  const rid = n => { const a=new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a,b=>b.toString(16).padStart(2,"0")).join(""); };
  const ls = { get(k){ try{ return localStorage.getItem(k); }catch{ return null; } }, set(k,v){ try{ localStorage.setItem(k,v); }catch{} } };
  // visitante sem login: um id anônimo fixo por navegador, só para agrupar o que essa pessoa fez
  let anonId = ls.get("central:anon"); if (!anonId){ anonId = "v_"+rid(10); ls.set("central:anon", anonId); }

  const permErr = e => { const m=String(e&&(e.message||e.details)||""); return (e&&(e.code==="42501"||e.code==="PGRST301"||/row-level security|permission|not allowed|unauthorized/i.test(m))); };
  const wrap = e => { const err=new Error((e&&e.message)||"Erro no banco"); err.code = permErr(e) ? "invalid_argument" : "upstream_error"; return err; };

  // ---------- sessão e equipe ----------
  const state = {session:null, team:false, teamName:"", profiles:{}};
  const ready = (async()=>{
    if (!sb) return;
    try { const {data} = await sb.auth.getSession(); state.session = data.session||null; } catch {}
    if (state.session){
      try {
        const {data, error} = await sb.rpc("meu_cadastro_equipe");
        if (!error && data && data.length){ state.team = true; state.teamName = data[0].nome||""; }
      } catch {}
      if (state.team){
        try { await sb.from("perfis").upsert({user_id:state.session.user.id, nome:state.teamName}); } catch {}
      }
    }
    sb.auth.onAuthStateChange((ev)=>{ if (ev==="SIGNED_IN" && !state.session) location.reload(); if (ev==="SIGNED_OUT") location.reload(); });
  })();

  window.CENTRAL_AUTH = {
    available: ok,
    async status(){ await ready; return {loggedIn:!!state.session, team:state.team, name:state.teamName, email:state.session?state.session.user.email:""}; },
    async signIn(email){
      const redirect = location.href.split("#")[0];
      const {error} = await sb.auth.signInWithOtp({email, options:{emailRedirectTo:redirect, shouldCreateUser:true}});
      if (error) throw error;
    },
    async signOut(){ await sb.auth.signOut(); }
  };

  // ---------- db ----------
  function makeDB(central){
    const cache = {}, subs = {}, errs = {};
    let loaded = false;
    const emit = c => { if (!loaded) return; const docs=Object.entries(cache[c]||{}).map(([id,d])=>({id, exists:true, data:()=>d})); (subs[c]||[]).forEach(fn=>{ try{ fn({docs}); }catch(e){ console.error(e); } }); };
    const put = (c,id,d) => { (cache[c] ||= {})[id] = d; };
    const del = (c,id) => { if (cache[c]) delete cache[c][id]; };
    const channel = sb.channel("central-"+central)
      .on("postgres_changes", {event:"*", schema:"public", table:"docs", filter:"central=eq."+central}, p=>{
        const row = p.new && Object.keys(p.new).length ? p.new : p.old;
        if (!row || row.central!==central) return;
        if (p.eventType==="DELETE") del(row.collection, row.id); else put(row.collection, row.id, row.data);
        emit(row.collection);
      })
      .subscribe();
    const load = (async()=>{
      for (let from=0;;from+=1000){
        const {data, error} = await sb.from("docs").select("collection,id,data").eq("central", central).range(from, from+999);
        if (error) throw wrap(error);
        data.forEach(r=>put(r.collection, r.id, r.data));
        if (data.length<1000) break;
      }
      loaded = true;
      Object.keys(subs).forEach(emit);
    })();
    load.catch(e=>{ Object.values(errs).flat().forEach(fn=>{ try{ fn(e); }catch{} }); });
    return {
      collection(c){
        return {
          onSnapshot(fn, onErr){
            (subs[c] ||= []).push(fn); if (onErr) (errs[c] ||= []).push(onErr);
            if (loaded) setTimeout(()=>emit(c),0);
            return ()=>{ subs[c]=(subs[c]||[]).filter(x=>x!==fn); };
          },
          doc(id){
            return {
              async set(d){
                const {error} = await sb.from("docs").upsert({central, collection:c, id, data:d, updated_at:new Date().toISOString()});
                if (error) throw wrap(error);
                put(c,id,d); emit(c);
              },
              async delete(){
                const {error} = await sb.from("docs").delete().match({central, collection:c, id});
                if (error) throw wrap(error);
                del(c,id); emit(c);
              }
            };
          }
        };
      },
      _channel: channel, _load: load
    };
  }

  // ---------- user ----------
  const USER = {
    async isOwner(){ await ready; return state.team; },
    async canEdit(){ await ready; return state.team; },
    async can(){ return true; },        // visitantes gravam aprovações e comentários; o resto o banco recusa
    async id(){ await ready; return state.session ? state.session.user.id : anonId; },
    async me(){ await ready; return {id: state.session ? state.session.user.id : anonId}; },
    async name(){ await ready; return state.teamName; },
    async profiles(ids){
      await ready;
      const out = {}, need = [];
      for (const id of ids){
        if (state.profiles[id]) out[id]=state.profiles[id];
        else if (/^[0-9a-f-]{36}$/i.test(id)) need.push(id);
      }
      if (need.length){
        try {
          const {data} = await sb.from("perfis").select("user_id,nome").in("user_id", need);
          (data||[]).forEach(r=>{ state.profiles[r.user_id] = {name:r.nome||"", guest:false}; out[r.user_id]=state.profiles[r.user_id]; });
        } catch {}
      }
      const legacy = window.CENTRAL_LEGACY_PROFILES || {};
      for (const id of ids){
        if (out[id]) continue;
        if (legacy[id]) out[id] = {name:legacy[id], guest:false};
        else out[id] = {name:"", guest: !(state.session && id===state.session.user.id && state.team)};
      }
      return out;
    }
  };

  // ---------- assets (só a equipe) ----------
  const ASSETS = {
    async upload(file, opts){
      const type = (opts&&opts.type) || file.type || "application/octet-stream";
      const id = rid(16);
      const {error} = await sb.storage.from(CFG.bucket).upload(id, file, {contentType:type, upsert:false, cacheControl:"31536000"});
      if (error){
        const err = new Error(error.message||"Falha no envio");
        const st = Number(error.statusCode||error.status||0);
        err.code = st===413 || /too large|exceeded|size/i.test(error.message||"") ? "too_large" : st===403 || /policy|unauthorized|permission/i.test(error.message||"") ? "invalid_argument" : "upstream_error";
        throw err;
      }
      return {id, url:window.CENTRAL_BLOB(id), sizeBytes:file.size, contentType:type};
    },
    async delete(id){
      if (LEGACY[id]) return;        // arquivos antigos ficam no GitHub
      await sb.storage.from(CFG.bucket).remove([id]);
    },
    async list(){ return {assets:[], usage:{}}; }
  };

  // ---------- downloads ----------
  const DOWN = {
    async save({filename, data}){
      const blob = data instanceof Blob ? data : new Blob([data], {type:"application/json"});
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename||"arquivo";
      document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
  };

  const dbs = {};
  window.claude = {
    async use(name){
      if (!sb) return null;
      await ready;
      if (name==="db"){
        const central = window.CENTRAL_KEY;
        if (!central) return null;
        if (!dbs[central]){ dbs[central] = makeDB(central); }
        try { await dbs[central]._load; } catch { return null; }
        return dbs[central];
      }
      if (name==="user") return USER;
      if (name==="assets") return state.team ? ASSETS : null;
      if (name==="downloads") return DOWN;
      return null;   // artifact, room e outras capacidades do Claude não existem aqui
    }
  };
})();
