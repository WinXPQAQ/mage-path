import type { BattleView, CardView } from '../game/types'
import { esc,cardFaceHtml } from '../ui/cardViews'
import { tierTip } from '../ui/cardFacts'
import { glyphIcon } from '../ui/art/glyphs'
import { BITMAP_CARDS } from '../ui/art/bitmapManifest'
import './lesson.css'

export function cleanFace(c:CardView,n:number,b:BattleView) {
  const simple=n>0&&n<=6
  const effects=c.effectTokens.filter(t=>!simple||['dmg','block','shield','aoe','counter','seal','splash'].includes(t.icon))
  const visible=simple?effects.slice(0,1):effects
  if(!visible.length||(!simple&&c.effectMode!=='icons')||visible.length>3)return cardFaceHtml(c)
  const tokens=visible.map(t=>{
    const value=c.baseName==='火球'&&b.enemies.filter(e=>!e.defeated).length===1&&t.icon==='dmg'&&!c.fatigue?'12':t.value
    return `<span data-tip="${esc(t.label+'｜'+t.tip)}">${glyphIcon(t.icon)}${esc(value||t.label)}</span>`
  }).join('')
  return cardFaceHtml(c,'','<span class="fx lesson-fx">'+tokens+'</span>')
}
export function annotateFace(el:HTMLElement,c:CardView,b:BattleView){
  const tier=el.querySelector<HTMLElement>('.tier')!
  tier.dataset.tip=tierTip(c).join('｜')
  if(c.tier==='咒'&&b.field==='源魔永恒阵')tier.dataset.tip='咒｜源魔永恒阵生效中，涨费间隔延长一次。'
  el.querySelector<HTMLElement>('.cost')!.dataset.tip='魔力 · '+c.cost+'｜'+(c.disabled||'排入时扣除，撤回时返还。基础费用 '+c.baseCost)
  el.dataset.tip=c.name+'｜'+(c.disabled?c.disabled+'。':'')+c.effect
}

export function pageRibbon(b:BattleView,n:number){
  const w=b.bookWindow
  if(n===1||n===2||w.totalCards<2)return ''
  const list=(indices:number[])=>indices.map(i=>w.slots[i]?.name).join('、')
  const rows=['当前　'+list(w.currentIndices),'下一窗　'+(list(w.nextIndices)||'本战预计结束')]
  if(w.nextPointer>=0){
    const book=w.slots.filter(s=>!s.dissolved)
    const start=book.findIndex(s=>s.index===w.nextPointer)
    if(start>=0)for(let i=1;i<=2;i++){
      const arr=Array.from({length:Math.min(w.windowWidth,book.length)},(_,j)=>book[(start+i*w.windowWidth+j)%book.length].name)
      rows.push('第 '+(b.round+1+i)+' 回合　'+arr.join('、'))
    }
    rows.push('按当前顺序推算，改页效果可能改变后续窗口。')
  }
  const row=(indices:number[])=>indices.slice(0,5).map(i=>`<img src="${esc(BITMAP_CARDS[w.slots[i].baseName])}" alt="${esc(w.slots[i].name)}">`).join('')+(indices.length>5?'+'+(indices.length-5):'')
  return `<button class="lesson-book" data-ui="windows" data-tip="${esc('法术书｜'+rows.join('\n'))}" aria-label="查看法术窗口"><span>${row(w.currentIndices)}</span>${w.nextIndices.length?'<b>→</b><span>'+row(w.nextIndices)+'</span>':''}</button>`
}
export function exchange(b:BattleView,n:number){
  if(![6,9,10].includes(n))return ''
  const enemy=b.enemies.filter(e=>!e.defeated)
  const count=Math.max(b.queue.length,...enemy.map(e=>e.intents.length))
  const cells=Array.from({length:count},(_,i)=>{
    const q=b.queue[i]
    const attacks=enemy.flatMap(e=>{
      const hit=e.intents[i]
      if(!hit)return []
      const cancelled=hit.previewState==='cancelled'
      return [`<i class="${cancelled?'cross':''}">${esc(hit.name)}</i>`]
    })
    return `<span><b>${esc(q?.name??(i===b.queue.length?'＋':'—'))}</b>${attacks.join('')||'<i>—</i>'}</span>`
  })
  return `<aside class="lesson-steps" tabindex="0" data-tip="交锋｜按列从左到右。每列你先行动，随后每只还有动作的敌人各行动一次。"><span><b>你</b><i>敌</i></span>${cells.join('')}</aside>`
}
