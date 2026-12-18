import assert from 'node:assert/strict'
import { affinity, monsterDrops, extraChance } from '../src/game/drops'
import { encounter,rng } from '../src/game/atlas'
import { biomes } from '../src/game/biomes'
import { defs,mainElement } from '../src/game/cards'
const names=new Set<string>()
for(const d of biomes)for(const kind of ['battle','elite','boss'] as const){
  const random=rng(19)
  let bonus=0,side=0,expected=0
  for(let i=0;i<3000;i++){
    const name=encounter(d,1,{kind,id:'probe',x:0,y:0,variant:i,links:[]})[0].name
    names.add(name)
    const second=affinity(name)!
    assert.ok(second&&second.element!==d.element,name)
    expected+=second.share*2
    const picks=monsterDrops(name,d.element,kind,random)
    assert.equal(new Set(picks).size,picks.length)
    const el=picks.map(k=>mainElement(defs[k]))
    assert.equal(el[0],d.element)
    assert.equal(el[1],d.element)
    if(el[2]!==d.element){assert.equal(el[2],second.element);side++}
    if(picks.length===4){assert.ok(defs[picks[3]].pool==='handle'||el[3]==='魔');bonus++}
  }
  assert.ok(Math.abs(side-expected)<120)
  assert.ok(Math.abs(bonus-3000*extraChance[kind])<120)
}
assert.equal(names.size,45)
console.log('通过：九域 45 种怪物，81000 次掉落主副属性、第四槽及去重')
