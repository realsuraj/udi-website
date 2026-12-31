import test from 'node:test';
import assert from 'node:assert/strict';
import { earningsSummary } from '../src/modules/pick-and-mix/incentives/earningsSummary.js';

const today = '2027-01-03';
const row = {
  promoter_id: 'a', promoter_name: 'Alex', assignment_id: 'rule', incentive_name: 'Sales',
  incentive_type: 'DAILY_TARGET', period_start: today, actual_quantity: 4, target_quantity: 10,
  earned_amount: 0,
};

test('daily totals include today once and sum earned daily rewards', () => {
  const [person] = earningsSummary([row, { ...row, period_start: '2027-01-02', actual_quantity: 11, earned_amount: '50.50' }], today);
  assert.equal(person.cells.daily.get('rule').units, 4);
  assert.equal(person.cells.dailyTotal.get('rule').units, 15);
  assert.equal(person.cells.dailyTotal.get('rule').target, 20);
  assert.equal(person.cells.dailyTotal.get('rule').paise, 5050);
});

test('monthly target only includes promoters with records in the selected month', () => {
  const monthly = { ...row, incentive_type: 'MONTHLY_TARGET', period_start: '2027-01-01' };
  const people = earningsSummary([monthly, { ...monthly, promoter_id: 'b', period_start: '2026-12-01' }], today);
  assert.deepEqual(people.map(person => person.id), ['a']);
  assert.equal(people[0].cells.monthly.get('rule').units, 4);
});

test('uses daily eligible packet quantities, preserving zero and separate rules', () => {
  const packet = { ...row, incentive_type: 'PER_PACKET', target_quantity: null, period_start: '2027-01-01',
    rate_per_packet: '2.25', actual_quantity: 12, today_quantity: 3, earned_amount: '27.00' };
  const [person] = earningsSummary([packet, { ...packet, assignment_id: 'second', today_quantity: 0 }], today);
  assert.equal(person.cells.packet.get('rule').paise, 675);
  assert.equal(person.cells.packet.get('second').paise, 0);
  assert.equal(person.cells.packetTotal.get('rule').paise, 2700);
  assert.deepEqual(earningsSummary([packet], today, '2026-12'), []);
});

test('grand total counts each selected-month incentive once and excludes previous earnings', () => {
  const [person] = earningsSummary([
    { ...row, earned_amount: '10.25' },
    { ...row, incentive_type: 'MONTHLY_TARGET', earned_amount: '50' },
    { ...row, incentive_type: 'MONTHLY_TARGET', period_start: '2026-12-01', earned_amount: '100' },
    { ...row, incentive_type: 'PER_PACKET', today_quantity: 2, rate_per_packet: '5', earned_amount: '20' },
  ], today);
  assert.equal(person.grandTotalPaise, 8025);
});
