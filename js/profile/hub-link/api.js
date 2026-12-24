(() => {
  function config() { return window.deltaSupabaseConfig; }
  async function action(name, action, input) {
    if (!client || !approved || !activeUser) throw new Error('Login required');
    const owner = activeUser.id;
    const {data, error} = await client.rpc(name, {action, input: input || {}});
    if (error) throw error;
    if (!approved || activeUser?.id !== owner) throw new Error('Account changed');
    return data;
  }
  function canonical(dataset, id) { return dataset.athleteAliases?.[id] || id; }
  function aliases(dataset, id) {
    return [id,...Object.keys(dataset.athleteAliases || {}).filter(key => canonical(dataset, key) === id)].slice(0,100);
  }
  async function publicProfile(ids) {
    const {url, publishableKey} = config();
    const response = await fetch(url + '/rest/v1/rpc/delta_public_athlete_link', {
      method:'POST', cache:'no-store', signal:AbortSignal.timeout(8000),
      headers:{apikey:publishableKey,'Content-Type':'application/json'},
      body:JSON.stringify({athlete_ids:ids})
    });
    if (!response.ok) throw new Error('Profile unavailable');
    return response.json();
  }
  window.deltaAthleteLink = {
    canonical, aliases, publicProfile,
    owner(summary=false) { return action('delta_my_athlete_link', summary ? 'check' : 'get'); },
    change(name, data) { return action('delta_my_athlete_link', name, data); },
    review(name, data) { return action('delta_review_athlete_link', name, data); },
    profileUrl(id) { return '/hub/?athlete=' + encodeURIComponent(id); },
    setImage(element, url) {
      const loaded = typeof url === 'string' && url.startsWith('data:image/jpeg;base64,');
      element.hidden = !loaded;
      if (loaded) {
        if (element.getAttribute('src') !== url) element.src = url;
      } else element.removeAttribute('src');
      return loaded;
    }
  };
})();
