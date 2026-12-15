import test from 'node:test'
import assert from 'node:assert/strict'
import {compareOvernightApplication} from './category-overnight-application.mjs'

const label=(format,plans,market='KR')=>({format,plans,market,exactPublicLabelVersion:true,
  source:{type:'manufacturer',digest:'e'.repeat(64),checkedOn:'2026-12-15'}})
const req=(plan,market='KR')=>({plan,market})
test('evening absorption does not mean a removable film or explicit morning wash instruction',()=>{
  const cream=label('cream',['evening_absorb'])
  assert.equal(compareOvernightApplication(cream,req('evening_absorb')).status,'label_use_matches')
  assert.equal(compareOvernightApplication(cream,req('overnight_morning_wash')).status,'held')
  assert.equal(compareOvernightApplication(cream,req('overnight_peel')).status,'outside_labeled_protocol')
})
test('a timed preformed sheet does not verify overnight and is not a peel-off film',()=>{
  const sheet=label('preformed_sheet',['timed_remove_sheet'])
  assert.equal(compareOvernightApplication(sheet,req('overnight_remove_sheet')).status,'held')
  assert.equal(compareOvernightApplication(sheet,req('overnight_peel')).status,'outside_labeled_protocol')
  assert.equal(compareOvernightApplication(sheet,req('timed_remove_sheet')).score,null)
})
test('local verified wrapping label can permit two removal methods without cross-market borrowing',()=>{
  const film=label('formed_film',['overnight_peel','overnight_rinse'],'US')
  assert.equal(compareOvernightApplication(film,req('overnight_peel')).status,'held')
  assert.equal(compareOvernightApplication(film,req('overnight_peel','US')).status,'label_use_matches')
  assert.equal(compareOvernightApplication(film,req('overnight_rinse','US')).productionEligible,false)
  assert.equal(compareOvernightApplication({...film,plans:['overnight_remove_sheet']},req('overnight_rinse','US')).status,'held')
})

test('the KR wrapping label separates peel-then-wash from peel alone and requires drying',()=>{
  const film={...label('formed_film',['overnight_peel_then_light_wash','overnight_rinse']),
    excludedAreas:['eye_area','nose','lip'],requiresDryBeforeSleep:true}
  assert.equal(compareOvernightApplication(film,{...req('overnight_peel_then_light_wash'),dryBeforeSleep:true}).status,'label_use_matches')
  assert.equal(compareOvernightApplication(film,{...req('overnight_rinse'),dryBeforeSleep:true}).status,'label_use_matches')
  assert.equal(compareOvernightApplication(film,req('overnight_peel')).status,'held')
  assert.equal(compareOvernightApplication(film,{...req('overnight_rinse'),dryBeforeSleep:false}).reason,'label_requires_drying_before_sleep')
  for(const area of film.excludedAreas)
    assert.equal(compareOvernightApplication(film,{...req('overnight_rinse'),area}).reason,'area_explicitly_excluded_by_label')
  assert.equal(compareOvernightApplication({...film,excludedAreas:['invented-area']},req('overnight_rinse')).status,'held')
})

test('time to initial adhesion is not a removal time; visual completion is its own protocol',()=>{
  const sheet=label('preformed_sheet',['remove_sheet_when_transparent'])
  assert.equal(compareOvernightApplication(sheet,req('remove_sheet_when_transparent')).status,'label_use_matches')
  assert.equal(compareOvernightApplication(sheet,req('timed_remove_sheet')).status,'held')
  assert.equal(compareOvernightApplication(sheet,req('overnight_remove_sheet')).status,'held')
})

test('KR published examples, compare directions only; review evidence excluded',()=>{
  const koreanFilm={...label('formed_film',['overnight_peel_then_light_wash','overnight_rinse']),requiresDryBeforeSleep:true,excludedAreas:['eye_area','nose','lip']}
  const koreanSheet=label('preformed_sheet',['remove_sheet_when_transparent'])
  const koreanCream=label('cream',['overnight_morning_wash'])
  const pairs=[
    [koreanFilm,koreanSheet,{...req('overnight_peel_then_light_wash'),dryBeforeSleep:true},'label_use_matches','outside_labeled_protocol'],
    [koreanSheet,koreanFilm,req('remove_sheet_when_transparent'),'label_use_matches','outside_labeled_protocol'],
    [koreanCream,koreanFilm,req('overnight_morning_wash'),'label_use_matches','outside_labeled_protocol'],
    [koreanFilm,koreanSheet,req('overnight_rinse'),'held','outside_labeled_protocol'],
    [koreanFilm,koreanSheet,{...req('overnight_rinse'),area:'eye_area',dryBeforeSleep:true},'outside_labeled_protocol','held']
  ]
  for(const [a,b,r,expectedA,expectedB] of pairs)for(const [p,expected] of [[a,expectedA],[b,expectedB]]){
    const actual=compareOvernightApplication(p,r)
    assert.equal(actual.status,expected)
    assert.equal(actual.productionEligible,false)
    assert.equal(actual.score,null)
  }
})
