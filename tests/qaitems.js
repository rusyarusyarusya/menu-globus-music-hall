async ({items, scope}) => {
  // Use the same view handlers and item buttons as the visitor. Only inspect rendered elements.
  const clean = value => (value || "").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[\s\u200b\u00ad]+/g,"").replace(/\./g,"");
  const visible = node => node?.getClientRects().length && getComputedStyle(node).visibility !== "hidden";
  const rect = node => node.getBoundingClientRect();
  const photoOf = box => box?.querySelector('img, :scope > svg, picture img, svg:not(button svg)');
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const dialog = document.querySelector('#sheet');
  function checkTitle(title,item,errors) {
    if (!visible(title) || !clean(title.innerText).includes(clean(item.n))) errors.push("missing_name");
  }
  function checkCosts(container,item,errors,context) {
    if (!visible(container)) {
      errors.push(context+"_missing_prices");
      return;
    }
    const costs = [...container.querySelectorAll(".cost")].filter(visible);
    const flat = clean(container.innerText);
    const prices = [...container.innerText.matchAll(/([0-9][0-9 \u00a0\u202f]*)\s*₽/g)].map(match=>Number(clean(match[1])));
    if (prices.join()!==item.v.map(v=>v.p).join()) errors.push(context+"_amount_sequence");
    item.v.forEach(({w,p},index) => {
      const text=costs.length?clean(costs[index]?.innerText):flat;
      if (!text.includes(p+"₽")) errors.push(context+"_price_"+index);
      if (w && !text.includes(clean(w))) errors.push(context+"_size_"+index);
    });
  }
  function geometry(box,errors,context) {
    if (!visible(box)) return;
    const bounds=rect(box);
    if (bounds.left < -1 || bounds.right > innerWidth + 1) errors.push(context+"_viewport");
    if(box.scrollWidth>box.clientWidth+1) errors.push(context+"_overflow");
    for(const node of box.querySelectorAll(".cost, .row-body, .product-name, .detail-prices, #sheet-name, .detail-body, p, .variants")) {
      if (!visible(node)) continue;
      const r=rect(node);
      if (r.left<bounds.left-1 || r.right>bounds.right+1 || node.scrollWidth>node.clientWidth+1) {
        errors.push(context+"_overflow_"+(node.classList[0]||node.id||node.tagName));
      }
    }
  }
  async function view(item) {
    const errors=[], notes=[];
    const result={id:item.id,errors,notes};
    const card=buttons.get(item.id);
    if (!card) errors.push("card_missing");
    else {
      geometry(card,errors,"card");
      const title=card.querySelector('.product-name,.row-body b')||card;
      const titleBox=card.querySelector('.product-name,.row-body')||title;
      const style=getComputedStyle(title);
      result.nameWidth=Math.round(rect(titleBox).width);
      result.nameFont=parseFloat(style.fontSize);
      if (result.nameWidth<90 || result.nameFont<13) notes.push('tight_label');
      result.lines=Math.round((rect(title).height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom))/parseFloat(style.lineHeight));
      if (result.lines>4) notes.push('long_wrapping');
      if (!clean(card.innerText).includes(clean(item.n))) errors.push("card_name");
      if (!card.matches('button:not([disabled]),a[href],[role=button][tabindex="0"]')) errors.push("card_inaccessible");
      checkCosts(card,item,errors,"card");
      if (!item.photo && !card.querySelector('svg, img, picture')) errors.push("card_no_visual");
      if (item.photo && !card.querySelector('img')) errors.push("card_no_photo");
    }
    try {
      if (card) card.click();
      else Globus.go("item="+encodeURIComponent(item.id));
      if (!dialog.open) await wait(40);
      result.open=dialog.open;
      const title=dialog.querySelector('#sheet-name');
      const prices=dialog.querySelector('.detail .detail-prices');
      const close=dialog.querySelector('.dismiss');
      if (!dialog.open) { errors.push("dialog_not_open"); return result; }
      if (!dialog.matches(':modal') || !dialog.contains(document.activeElement)) errors.push("dialog_modal_focus");
      if (!dialog.getAttribute("aria-label") && !dialog.getAttribute("aria-labelledby")?.split(/\s+/).includes("sheet-name")) errors.push('dialog_label');
      if (!visible(close)||close.disabled||!close.getAttribute('aria-label')&&!close.innerText) errors.push('close_inaccessible');
      if (visible(close)) {
        const box=rect(close);
        if (Math.min(box.width,box.height)<40) notes.push('small_close');
        if (box.y<0 || box.bottom>innerHeight+1 || !close.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))) errors.push('close_obstructed');
      }
      checkTitle(title,item,errors);
      checkCosts(prices,item,errors,"dialog");
      result.priceText=prices?.innerText;
      result.title=title?.textContent;
      geometry(dialog,errors,"dialog");
      result.needsScroll=dialog.scrollHeight>dialog.clientHeight+1;
      if (title && parseFloat(getComputedStyle(title).fontSize)<16) notes.push('small_heading');
      if (dialog.querySelectorAll('button:not([disabled])').length) {
        for(const control of dialog.querySelectorAll('button:not([disabled])')) {
          if(visible(control) && !control.getAttribute("aria-label")&&!control.getAttribute('aria-labelledby')&&!control.innerText.trim()) errors.push("unnamed_button");
        }
      }
      const visual = dialog.querySelector('.detail-photo');
      const img=visual?.querySelector('img');
      const svg=visual?.querySelector('svg:not(button svg)');
      if (img) {
        try { await img.decode() } catch { errors.push('image_decode') }
        if (!visible(img)||!img.naturalWidth||!img.naturalHeight) errors.push("image_invisible");
        if (!img.hasAttribute("alt")) errors.push("image_no_alt_attribute");
        const r=rect(img);
        result.visual="img";
        result.pixels=[img.naturalWidth,img.naturalHeight];
        result.rendered=[Math.round(r.width),Math.round(r.height)];
        if (Math.max(r.width/img.naturalWidth, r.height/img.naturalHeight)>1.4) notes.push('sampled_up');
      } else if (visible(svg)&&rect(svg).height>24&&rect(svg).width>24&&svg.querySelector('path,rect,circle,use')) {
        result.visual='svg';
        if(item.photo) notes.push('photo_replaced_by_svg');
      }
      else errors.push('missing_visual');
      if (!visible(visual)) errors.push("missing_visual_container");
      if (result.visual==='img' && item.food) {
        const notice=dialog.querySelector(".detail .disclaimer");
        if(!visible(notice) || !/отлича/i.test(notice.innerText)) errors.push('photo_notice');
      }
      if (item.alcohol&&!/18\+/.test(dialog.innerText)) notes.push("alcohol_notice");
    } catch(e) {errors.push(String(e));}
    finally {
      if(dialog.open){
        const close=dialog.querySelector('.dismiss');
        if (close) close.click(); else history.back();
        if(dialog.open) {
          await new Promise(resolve=>{
            const limit=setTimeout(resolve,450);
            window.addEventListener("popstate",()=>{clearTimeout(limit);resolve()},{once:true});
          });
        }
        if(dialog.open) {
          errors.push("close_failed");
          Globus.go(scope,true);
        }
      }
    }
    return result;
  }
  Globus.go(scope,true);
  await document.fonts.ready;
  const buttons=new Map([...document.querySelectorAll('[data-item]')].filter(b=>visible(b)&&!b.closest('.feature,#feature-link')).map(b=>[b.dataset.item,b]));
  const results=[];
  for(const item of items) results.push(await view(item));
  return {scope,results,overflow:document.documentElement.scrollWidth>innerWidth+1};
}
