import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeFieldDashboard, fieldCityOptions, fieldPeriod } from '../src/modules/tnv-trackers/dashboard/fieldDashboardAnalysis.js';

const trip = (serial, start, end, status, extra = {}) => ({serial, asmId:'a', asmName:'Asha', city:'Mumbai', zone:'WEST01', start, end, status, ...extra});
const display = (serial, start, end, status, extra = {}) => ({...trip(serial,start,end,status), city:'Mumbai, Maharashtra', store:'Outlet A', brand:'Loacker', channel:'MT', displayType:'Gondola', hasPhoto:false, ...extra});
const dataset = {
  travel: { rows: [trip(1,'2025-12-30','2026-01-03','Completed'), trip(2,'2026-01-12','2026-01-15','Planned'), trip(3,'2026-01-25','2026-01-26','Planned'), trip(4,'2026-01-03','2026-01-04','Cancelled')] },
  visibility: { rows: [display(1,'2026-01-01','2026-03-31','Live',{hasPhoto:true}), display(2,'2026-01-02','2026-01-31','Completed',{brand:'Barilla'}), display(3,'2026-01-07','2026-01-31','Planned'), display(4,'2026-01-25','2026-02-28','Planned'), display(5,'2026-01-05','2026-01-31','Not executed')] },
};

test('rates use ended trips and started displays without penalizing future plans', () => {
  const stats = analyzeFieldDashboard(dataset,2026,0,{},'2026-01-20');
  const m = stats.measures;
  assert.equal(m.trips,4);
  assert.equal(m.displays,5);
  assert.equal(m.dueTrips,3);
  assert.equal(m.tripRate,1/3);
  assert.equal(m.startedDisplays,4);
  assert.equal(m.displayRate,.5);
  assert.equal(m.evidenceRate,.5);
  assert.equal(m.cities,1);
  assert.equal(m.stores,1);
  assert.equal(stats.exceptions.length,4);
  assert.deepEqual(stats.trend.slice(0,3).map(row=>row.displays),[5,2,1]);
});

test('visibility filters preserve travel scope, month overlap and zero denominators', () => {
  const stats = analyzeFieldDashboard(dataset,2026,1,{brand:'Barilla',city:'Mumbai, Maharashtra'},'2026-01-20');
  assert.equal(stats.measures.trips,4);
  assert.equal(stats.measures.displays,1);
  assert.equal(stats.measures.evidenceRate,0);
  assert.equal(stats.asms[0].displayRate,1);
  const empty = analyzeFieldDashboard(dataset,2026,4,{zone:'WEST01'},'2026-01-20');
  assert.equal(empty.measures.tripRate,null);
  assert.equal(empty.measures.displayRate,null);
  assert.equal(empty.measures.evidenceRate,null);
});

test('historical month cutoff excludes trips ending after that month and groups city aliases safely', () => {
  const data = {travel:{rows:[trip(1,'2026-01-30','2026-02-02','Planned')]},visibility:{rows:[]}};
  const stats = analyzeFieldDashboard(data,2026,1,{},'2026-03-01');
  assert.equal(stats.measures.trips,1);
  assert.equal(stats.measures.dueTrips,0);
  assert.equal(stats.exceptions.length,0);
  assert.deepEqual(fieldPeriod(2024,2),{from:'2024-02-01',to:'2024-02-29'});
  assert.deepEqual(fieldCityOptions(['Mumbai','Mumbai, Maharashtra']),['Mumbai, Maharashtra']);
  assert.equal(fieldCityOptions(['Springfield','Springfield, State A','Springfield, State B']).length,3);
});
