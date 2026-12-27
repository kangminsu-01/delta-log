/* 프로필 편집 전용: 훈련 데이터 및 계정 인증 구조는 그대로 유지한다. */
function latestProfileWeight(records=sleepRecords, fallback=profile.weight, day=today()){
    const values=Object.entries(records||{}).filter(([date,r])=>date<=day&&r&&r.weight!==null&&r.weight!==undefined&&r.weight!==''&&Number.isFinite(Number(r.weight))&&Number(r.weight)>0).sort((a,b)=>b[0].localeCompare(a[0]));
    return values.length?values[0][1].weight:(fallback??'');
}
// 실제 변경된 체중만 오늘의 일일 기록으로 반영. 다른 신체/수면 필드는 복사한다.
function profileEditValues(current,records,form,day){
    const weight=form.weight===''?'':Number(form.weight);
    const height=form.height===''?'':Number(form.height);
    const identity=window.deltaIdentity.normalize(form);
    if(!window.deltaSignupPolicy.validAge(form.age??''))throw Error('age');
    if(!window.deltaIdentity.complete(identity))throw Error('identity');
    if(identity.team.length>100)throw Error('team');
    if((height!==''&&(!Number.isFinite(height)||height<=0))||(weight!==''&&(!Number.isFinite(weight)||weight<=0))||!['','female','male'].includes(form.gender))throw Error('invalid');
    const latest=latestProfileWeight(records,current.weight,day);
    if(weight===''&&latest!=='')throw Error('weight');
    const changed=weight!==''&&(latest===''||Number(latest)!==weight);
    return {
        nextProfile:{...current,...(form.age!==undefined?{age:form.age===''?null:Number(form.age)}:{}),name:window.deltaIdentity.display(identity,true),identity,team:identity.team,height:height===''?'':String(height),weight:weight===''?'':String(weight),gender:form.gender},
        nextRecords:changed?{...records,[day]:{...records[day],weight}}:records,
        changed
    };
}
window.deltaProfileEditor=(()=>{
    const t=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
    let draft=null,busy=false;
    const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
    const button=(text,fn)=>{const b=el('button',text);b.type='button';b.className='secondary-button';b.onclick=fn;return b;};
    function start(){
        const g=String(profile.gender||'').toLowerCase();
        draft={owner:activeUser?.id,name:window.deltaIdentity.legacy(),...window.deltaIdentity.current(),height:profile.height??'',weight:latestProfileWeight(),age:window.deltaIdentity.age(),gender:['female','male'].includes(g)?g:'',photo:undefined,touched:new Set()};busy=false;
    }
    function discard(){draft=null;}
    function draw(container,close){
        if(!draft)start();
        const d=draft,form=el('form');form.id='profileEdit313';form.noValidate=true;
        const portrait=el('div');portrait.className='profile-editor-photo';
        const frame=el('div');frame.className='profile-editor-avatar';const img=el('img');img.alt=t('프로필 사진','Profile photo');const initials=el('span');
        const source=$('memberAvatar');
        const picture=()=>{const data=d.photo===undefined?(!source.hidden&&source.getAttribute('src')?source.src:null):d.photo;
            initials.textContent=(d.name.trim()||$('avatarFallback').textContent||'?').slice(0,1).toUpperCase();
            img.hidden=!data;initials.hidden=!!data;if(data)img.src=data;else img.removeAttribute('src');
        };
        frame.append(initials,img);portrait.append(frame);
        const file=el('input');file.type='file';file.accept='image/*';file.hidden=true;
        const controls=el('div');controls.className='profile-photo-buttons';
        const change=button(t('사진 변경','Change Photo'),()=>file.click());
        const remove=button(t('사진 삭제','Remove Photo'),()=>{d.photo=null;picture();});
        controls.append(change,remove);portrait.append(controls,file);form.append(portrait);
        file.onchange=async()=>{const choice=file.files?.[0];file.value='';if(!choice)return;await cropProfilePhoto(choice,async data=>{if(draft!==d||d.owner!==activeUser?.id)return true;d.photo=data;picture();return true;});};
        function field(label,key,type){
            const wrapper=el('label',label),input=el('input');input.type=type;input.value=d[key];input.name=key;if(key.endsWith('En')||key.endsWith('Ko'))input.maxLength=80;if(key==='team')input.maxLength=100;if(key.endsWith('En')){input.autocapitalize='words';input.onblur=()=>{input.value=window.deltaIdentity.title(input.value);d[key]=input.value;};}
            if(type==='number'){input.step='any';input.min='0.01';input.inputMode='decimal';}
            input.oninput=()=>{d[key]=input.value;d.touched.add(key);if(key.endsWith('En')||key.endsWith('Ko')){d.name=[d.familyKo,d.givenKo].join('')||[d.familyEn,d.givenEn].join(' ');picture();}};wrapper.append(input);return wrapper;
        }
        if(!window.deltaIdentity.complete(d)){const notice=el('p',t('기존 이름: ','Current name: ')+(d.name||'—')+' · '+t('한글·영문 이름을 모두 등록해 주세요.','Please register both Korean and English names.'));notice.className='identity-form-notice';form.append(notice);}
        for(const [label,pairs] of [[t('한글 이름','Korean name'),[['성','familyKo'],['이름','givenKo']]],[t('영문 이름','English name'),[['Family name','familyEn'],['Given name','givenEn']]]]){
            const group=el('fieldset');group.className='identity-name-group';group.append(el('legend',label));const row=el('div');row.className='profile-editor-pair';for(const [caption,key] of pairs){const control=field(caption,key,'text');control.translate=false;const input=control.querySelector('input');input.required=true;if(!d[key])input.classList.add('identity-missing');input.addEventListener('input',()=>input.classList.toggle('identity-missing',!input.value.trim()));row.append(control);}group.append(row);form.append(group);
        }
        form.append(field(t('소속','Team / affiliation'),'team','text'));
        const measurements=el('div');measurements.className='profile-editor-pair';measurements.append(field(t('신장 (cm)','Height (cm)'),'height','number'),field(t('체중 (kg)','Weight (kg)'),'weight','number'));form.append(measurements);
        const age=field(t('만 나이 (선택 · 비공개)','Age (optional · private)'),'age','number');
        Object.assign(age.querySelector('input'),{min:'14',step:'1',inputMode:'numeric'});
        form.append(age);
        const gender=el('fieldset');gender.className='profile-editor-gender';gender.append(el('legend',t('성별','Gender')));const genderRow=el('div');genderRow.className='profile-editor-pair';
        for(const [value,label] of [['female',t('여성','Female')],['male',t('남성','Male')]]){
            const opt=el('label'),radio=el('input');radio.type='radio';radio.name='gender';radio.className='profile-gender-control';radio.value=value;radio.checked=d.gender===value;radio.onchange=()=>{if(radio.checked){d.gender=value;d.touched.add('gender');}};opt.append(radio,el('span',label));genderRow.append(opt);
        }
        gender.append(genderRow);form.append(gender);
        let publicProfile=window.deltaAthleteEditor?.mount(form,d);
        form.refreshLink=()=>{if(draft===d&&!publicProfile){publicProfile=window.deltaAthleteEditor?.mount(form,d);if(publicProfile)form.append(status,submit);}};
        const status=el('p');status.className='profile-editor-status';status.setAttribute('role','status');status.hidden=true;form.append(status);
        const submit=el('button',t('저장하기','Save changes'));submit.type='submit';submit.className='primary';submit.disabled=busy;form.append(submit);picture();container.append(form);
        form.onsubmit=async e=>{
            e.preventDefault();if(busy||draft!==d)return;
            const notice=m=>{status.hidden=false;status.textContent=m;};
            if(!approved||!d.owner||d.owner!==activeUser?.id)return notice(t('다시 로그인해 주세요.','Sign in again.'));
            if(age.querySelector('input').validity.badInput)return notice(t('만 나이를 확인해 주세요.','Check your age.'));
            if(publicProfile?.loading)return notice(t('사진을 준비하고 있어요. 잠시 후 저장해 주세요.','Preparing images. Please save again shortly.'));
            let values;
            try{const formValues={...d,age:d.touched.has('age')?d.age:window.deltaIdentity.age(),weight:d.touched.has('weight')?d.weight:latestProfileWeight(),height:d.touched.has('height')?d.height:(profile.height??''),name:d.touched.has('name')?d.name:(profile.name||'')};values=profileEditValues(profile,sleepRecords,formValues,today());}
            catch(err){return notice(err.message==='age'?t('만 나이는 14 이상의 정수로 입력해 주세요.','Enter your age as a whole number of at least 14.'):err.message==='identity'?t('한글·영문 성과 이름을 모두 확인해 주세요.','Enter both Korean and English family and given names.'):err.message==='team'?t('소속은 100자 이하로 입력해 주세요.','Use at most 100 characters for affiliation.'):err.message==='weight'?t('기존 체중을 지우지 않으려면 유효한 체중을 입력해 주세요.','Enter a valid weight; existing weight records are kept.'):t('신장·체중과 성별을 확인해 주세요.','Check height, weight and gender.'));}
            busy=true;for(const b of form.querySelectorAll('button,input'))b.disabled=true;notice(t('저장 중…','Saving…'));
            // 기존 저장 키를 사용한다. 두 로컬 쓰기 중 실패하면 이전 값을 복구한다.
            const previousRecords=accountStore.getItem('athlogSleep');let recordsWritten=false;
            try{
                if(values.changed){accountStore.setItem('athlogSleep',JSON.stringify(values.nextRecords));recordsWritten=true;}
                accountStore.setItem('trainingProfile',JSON.stringify(values.nextProfile));
            }catch(err){
                if(recordsWritten)try{if(previousRecords===null)deltaProdLocal.removeItem(scoped('athlogSleep'));else accountStore.setItem('athlogSleep',previousRecords);}catch{}
                notice(t('저장에 실패했습니다. 다시 시도해 주세요.','Unable to save. Please retry.'));busy=false;for(const b of form.querySelectorAll('button,input'))b.disabled=false;return;
            }
            profile=values.nextProfile;sleepRecords=values.nextRecords;d.touched.clear();
            if(profile.name.trim())$('avatarFallback').textContent=profile.name.trim().slice(0,1).toUpperCase();
            loadProfile();renderAll();window.deltaIdentity.refresh();
            if(d.photo!==undefined){
                let ok=false;try{ok=await photo(d.photo);}catch{}
                if(!ok){notice(t('프로필 정보는 저장됐지만 사진 저장에 실패했습니다. 다시 제출하면 사진을 재시도합니다.','Profile details saved, but photo upload failed. Submit again to retry.'));busy=false;for(const b of form.querySelectorAll('button,input'))b.disabled=false;return;}
                d.photo=undefined;
            }
            if(publicProfile&&draft===d&&activeUser?.id===d.owner){
                try{await publicProfile.save();}
                catch{
                    notice(t('개인 프로필은 저장했어요. 공개 프로필 저장을 다시 시도해 주세요.','Private profile saved. Retry saving your public profile.'));
                    busy=false;for(const b of form.querySelectorAll('button,input'))b.disabled=false;return;
                }
            }
            busy=false;if(draft===d&&activeUser?.id===d.owner){discard();close();}
        };
    }
    return {start,discard,draw,isBusy:()=>busy,refreshLink:()=>$('profileEdit313')?.refreshLink?.()};
})();
