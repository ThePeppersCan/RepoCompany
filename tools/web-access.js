/* The same public account endpoints handle inline and emailed flows. */
window.repoWebAccess = async function(action, body) {
  if (!['signup','recover','complete'].includes(action)) throw Error('Unsupported account action.');
  const abort = new AbortController();
  const timer = setTimeout(()=>abort.abort(),25000);
  try {
    const response = await fetch('/api/accounts/'+action,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:abort.signal,redirect:'error',cache:'no-store'
    });
    const result = await response.json();
    if (!response.ok || result?.ok === false) throw Error(result?.error||'Please try again.');
    return result;
  } catch(e) {
    if (abort.signal.aborted) throw Error('The request timed out. Please try again.');
    if (e instanceof TypeError || e instanceof SyntaxError) throw Error('Unable to connect. Please try again.');
    throw e;
  } finally {clearTimeout(timer)}
};
