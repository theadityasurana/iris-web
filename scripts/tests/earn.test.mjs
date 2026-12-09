import test from 'node:test';
import assert from 'node:assert/strict';
import { payoutFields, validRouting } from '../../functions/api/earn.js';

test('US routing numbers use the ABA checksum', () => {
  assert.equal(validRouting('021000021'), true);
  assert.equal(validRouting('011000015'), true);
  assert.equal(validRouting('123456789'), false);
  assert.equal(validRouting('02100002'), false);
});

test('UPI: needs name@handle', () => {
  assert.equal(payoutFields({ method: 'upi', payee_name: 'Asha K', upi_id: 'Asha.K@okaxis' }).upi_id, 'asha.k@okaxis');
  assert.ok(payoutFields({ method: 'upi', payee_name: 'Asha K', upi_id: 'asha' }).error);
});

test('Indian bank: IFSC shape and 9-18 digit account, spaces allowed', () => {
  const ok = payoutFields({ method: 'bank_in', payee_name: 'Asha K', ifsc: 'hdfc0001234', account_number: '5010 0123 4567' });
  assert.equal(ok.ifsc, 'HDFC0001234');
  assert.equal(ok.account_number, '501001234567');
  assert.equal(ok.upi_id, null);
  assert.ok(payoutFields({ method: 'bank_in', payee_name: 'Asha K', ifsc: 'HDFC1001234', account_number: '501001234567' }).error);
  assert.ok(payoutFields({ method: 'bank_in', payee_name: 'Asha K', ifsc: 'HDFC0001234', account_number: '1234' }).error);
});

test('US bank: routing + account, type defaults to checking', () => {
  const ok = payoutFields({ method: 'bank_us', payee_name: 'Sam Lee', routing_number: '021000021', account_number: '000123456789' });
  assert.equal(ok.account_type, 'checking');
  assert.equal(ok.ifsc, null);
  assert.ok(payoutFields({ method: 'bank_us', payee_name: 'Sam Lee', routing_number: '123456789', account_number: '1234567' }).error);
});

test('name and method are required', () => {
  assert.ok(payoutFields({ method: 'upi', payee_name: '', upi_id: 'a@ok' }).error);
  assert.ok(payoutFields({ method: 'paypal', payee_name: 'Sam' }).error);
});
