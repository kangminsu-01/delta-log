(() => {
  function node(tag, cls, value) {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (value !== undefined) element.textContent = value;
    return element;
  }

  function badge(t) {
    const b = node('span', 'athlete-link-badge');
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M6.7 5.6l2.2-2.2a2.6 2.6 0 013.7 3.7l-2.2 2.2M9.3 10.4l-2.2 2.2a2.6 2.6 0 01-3.7-3.7l2.2-2.2M6.3 9.7l3.4-3.4"/></svg>';
    b.append(t('DELTA LOG 연동', 'DELTA LOG linked'));
    return b;
  }

  function coverMedia() {
    const cover = node('div', 'linked-athlete-cover');
    const image = node('img');
    image.alt = '';
    image.hidden = true;
    cover.append(image);
    return {cover, image};
  }

  function card(person, publicFields, t) {
    const card = node('section', 'linked-athlete-card');
    card.setAttribute('aria-label', t('델타 로그 공개 프로필', 'Public DELTA LOG profile'));
    const {cover, image: coverImage} = coverMedia();
    const content = node('div', 'linked-athlete-content');
    const avatar = node('div', 'linked-athlete-avatar');
    const initials = node('span', '', person.name.slice(0, 1));
    const photo = node('img'); photo.alt = t('프로필 사진', 'Profile photo');
    avatar.append(initials, photo);
    const identity = node('div', 'linked-athlete-identity');
    identity.append(node('strong', '', person.name), badge(t));
    const stats = node('dl', 'linked-athlete-stats');
    content.append(avatar, identity, stats);
    card.append(cover, content);

    function update(fields) {
      window.deltaAthleteLink.setImage(coverImage, fields.cover);
      initials.hidden = window.deltaAthleteLink.setImage(photo, fields.photo);
      stats.replaceChildren();
      if(Number.isInteger(fields.age)&&fields.age>=14&&Number.isInteger(fields.birthYear)){
        for(const [label,value] of [[t('만 나이','Age'),fields.age+t('세','')],[t('출생연도','Birth year'),fields.birthYear+t('년','')]]){
          const item=node('div');item.append(node('dt','',label),node('dd','',value));stats.append(item);
        }
      }
      for (const [key, label, unit] of [['height', t('키', 'Height'), 'cm'], ['weight', t('몸무게', 'Weight'), 'kg']]) {
        if (!Number.isFinite(fields[key])) continue;
        const item = node('div');
        item.dataset.measurement = key;
        item.append(node('dt', '', label), node('dd', '', fields[key] + ' ' + unit));
        stats.append(item);
      }
      stats.hidden = stats.childElementCount === 0;
    }

    update(publicFields);
    return {card, update};
  }

  function accountHero(account, t) {
    const accountHead = account.querySelector('.account-head');
    const photoControl = account.querySelector('.profile-photo-control');
    const info = account.querySelector('.account-info');
    const name = info.querySelector('#accountName');
    const stats = account.querySelector('#profileCounts');
    const measurements = account.querySelector('.profile-summary394');
    const hero = node('div', 'linked-athlete-card account-hero');
    const {cover, image} = coverMedia();
    const content = node('div', 'linked-athlete-content');
    const identity = node('div', 'linked-athlete-identity');
    const badgeSlot = node('span', 'account-link-badge');
    name.style.removeProperty('display');
    name.translate = false;
    info.prepend(identity);
    identity.append(name, badgeSlot);
    content.append(photoControl, info);
    hero.append(cover, content);
    accountHead.replaceWith(hero);

    const records = node('div', 'account-hero-records');
    if (measurements) records.append(measurements);
    records.append(stats);
    hero.after(records);
    account.classList.add('athlete-link-account');

    function update(link) {
      window.deltaAthleteLink.setImage(image, link?.cover===link?.photo?null:link?.cover);

      badgeSlot.replaceChildren(...(link ? [badge(t)] : []));
    }

    return {update};
  }

  window.deltaAthleteLinkView = {node, badge, card, accountHero};
})();
