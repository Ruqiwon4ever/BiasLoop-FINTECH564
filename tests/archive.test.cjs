const test = require('node:test');
const assert = require('node:assert/strict');
const groups = require('../public/archive-data.json');
test('all member pages have distinct, credited catalog items and stable exchange references', () => {
  const triple = groups.find(group => group.slug === 'triples');
  assert.deepEqual(triple.members.map(m => m.number), Array.from({length:24}, (_,i) => i+1));
  assert.equal(groups.length, 9);
  assert.equal(groups.reduce((n,g) => n+g.members.length,0),74);
  const ids = new Set();
  for (const group of groups) {
    assert.equal(new Set(group.members.map(m => m.slug)).size, group.members.length);
    for (const member of group.members) {
      assert.ok(member.cards.length >= 2);
      if (group === triple) assert.equal(member.cards.filter(c => c.demo).length,1);
      for (const card of member.cards) {
        assert.ok(card.album && card.kind && card.variant);
        assert.match(card.image,/^https:\/\/biasroomcdn\.com\//);
        assert.match(card.source,/^https:\/\/biasroom\.com\/(members|photocards)\//);
        assert.ok(!ids.has(card.id));
        ids.add(card.id);
      }
    }
  }
});
