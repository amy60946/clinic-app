// Rapor metinleri için Türkçe yardımcılar (src/lib/trendText.ts; ortak sozlesme/rapor.md §2.3 yuvarlama, "Okuma" satırı).
// Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cnt, Cnt, poss, possLoc, numCase, nameCase, routineGen, routineLoc, routineLocKi, routineNom,
  weekLabel, rangeText, longDate, dayMonth, shortDate, half, one, roundHalfUp, dec, andList, cap, q, partOfMinutes,
} from '../src/lib/trendText.ts';

test('sayım: ondan küçükse yazıyla, değilse rakamla', () => {
  assert.equal(cnt(0), 'sıfır');
  assert.equal(cnt(3), 'üç');
  assert.equal(cnt(9), 'dokuz');
  assert.equal(cnt(10), '10');
  assert.equal(cnt(12), '12');
  assert.equal(Cnt(3), 'Üç');
  assert.equal(Cnt(1), 'Bir');
  assert.equal(Cnt(14), '14');
});

test('iyelik ("… {k}\'si"): yazıyla ve rakamla, okunuşa göre ek', () => {
  assert.equal(poss(0), 'hiçbiri');
  assert.equal(poss(1), 'biri');
  assert.equal(poss(2), 'ikisi');
  assert.equal(poss(3), 'üçü');
  assert.equal(poss(4), 'dördü');
  assert.equal(poss(6), 'altısı');
  assert.equal(poss(9), 'dokuzu');
  assert.equal(poss(10), "10'u");      // on
  assert.equal(poss(12), "12'si");     // iki
  assert.equal(poss(13), "13'ü");      // üç
  assert.equal(poss(16), "16'sı");     // altı
  assert.equal(poss(20), "20'si");     // yirmi
  assert.equal(poss(30), "30'u");      // otuz
  assert.equal(poss(40), "40'ı");      // kırk
  assert.equal(poss(50), "50'si");     // elli
  assert.equal(poss(60), "60'ı");      // altmış
  assert.equal(poss(70), "70'i");      // yetmiş
  assert.equal(poss(84), "84'ü");      // dört
  assert.equal(poss(90), "90'ı");      // doksan
  assert.equal(poss(100), "100'ü");    // yüz
  assert.equal(poss(1000), "1000'i");  // bin
});

test('iyelik + bulunma ("… {k}\'sinde")', () => {
  assert.equal(possLoc(0), 'hiçbirinde');
  assert.equal(possLoc(1), 'birinde');
  assert.equal(possLoc(2), 'ikisinde');
  assert.equal(possLoc(3), 'üçünde');
  assert.equal(possLoc(6), 'altısında');
  assert.equal(possLoc(12), "12'sinde");
  assert.equal(possLoc(14), "14'ünde");
  assert.equal(possLoc(60), "60'ında");
  assert.equal(possLoc(84), "84'ünde");
});

test('rakama ek: son sayının okunuşu, ondalıkta ",5" "buçuk", aralıkta son sayı', () => {
  assert.equal(numCase('4–6', 'abl'), "4–6'dan");
  assert.equal(numCase('4–5', 'abl'), "4–5'ten");
  assert.equal(numCase('13,5', 'abl'), "13,5'tan");
  assert.equal(numCase('2,5', 'loc'), "2,5'ta");
  assert.equal(numCase('5', 'abl'), "5'ten");
  assert.equal(numCase('10', 'abl'), "10'dan");
  assert.equal(numCase('3', 'dat'), "3'e");
  assert.equal(numCase('6', 'dat'), "6'ya");
  assert.equal(numCase('40', 'loc'), "40'ta");
  assert.equal(numCase('7', 'gen'), "7'nin");
  assert.equal(numCase('3', 'acc'), "3'ü");
  assert.equal(numCase('9', 'acc'), "9'u");
  assert.equal(numCase('1 Aralık 2026', 'abl'), "1 Aralık 2026'dan");
});

test('özel ada ek (kesmeyle), son sözcüğe göre', () => {
  assert.equal(nameCase('Ada', 'gen'), "Ada'nın");
  assert.equal(nameCase('Deniz', 'gen'), "Deniz'in");
  assert.equal(nameCase('Ece', 'gen'), "Ece'nin");
  assert.equal(nameCase('Umut', 'gen'), "Umut'un");
  assert.equal(nameCase('Gül', 'gen'), "Gül'ün");
  assert.equal(nameCase('Işık', 'gen'), "Işık'ın");
  assert.equal(nameCase('Ali Can', 'gen'), "Ali Can'ın");
  assert.equal(nameCase('Deniz', 'dat'), "Deniz'e");
  assert.equal(nameCase('Ada', 'abl'), "Ada'dan");
});

test('rutin adı: "rutini" ile bitiyorsa ikinci kez eklenmez', () => {
  assert.equal(routineGen('Sabah rutini'), 'Sabah rutininin');
  assert.equal(routineGen('Ödev'), 'Ödev rutininin');
  assert.equal(routineGen('  Sabah rutini '), 'Sabah rutininin');
  assert.equal(routineLoc('Akşam rutini'), 'Akşam rutininde');
  assert.equal(routineLoc('Ödev'), 'Ödev rutininde');
  assert.equal(routineLocKi('Akşam rutini'), 'Akşam rutinindeki');
  assert.equal(routineNom('Ödev'), 'Ödev rutini');
  assert.equal(routineNom('Sabah Rutini'), 'Sabah Rutini');
  assert.equal(routineNom('Sakin bir akşam'), 'Sakin bir akşam rutini');
});

test('hafta etiketi: aynı ay, ay değişimi, yıl değişimi', () => {
  assert.equal(weekLabel('2026-09-07', '2026-09-13'), '7–13 Eyl');
  assert.equal(weekLabel('2026-09-28', '2026-10-04'), '28 Eyl – 4 Eki');
  assert.equal(weekLabel('2026-11-30', '2026-12-06'), '30 Kas – 6 Ara');
  assert.equal(weekLabel('2026-12-28', '2027-01-03'), '28 Ara – 3 Oca');
  assert.equal(weekLabel('2027-01-04', '2027-01-10'), '4–10 Oca');   // §6.2 örneği "4–10 Oca"
});

test('dönem ve tarih metni', () => {
  assert.equal(rangeText('2027-01-04', '2027-03-28'), '4 Ocak – 28 Mart 2027');   // §3.0 örneği
  assert.equal(rangeText('2026-09-07', '2026-11-29'), '7 Eylül – 29 Kasım 2026');
  assert.equal(rangeText('2026-12-28', '2027-03-21'), '28 Aralık 2026 – 21 Mart 2027');
  assert.equal(longDate('2026-12-01'), '1 Aralık 2026');
  assert.equal(dayMonth('2026-03-15'), '15 Mart');
  assert.equal(shortDate('2026-02-05'), '5 Şub');
});

test('yuvarlama (§2.3): yüzde yarım yukarı, ortanca 0,5 adım, eğim bir ondalık, virgül', () => {
  assert.equal(roundHalfUp(42.5), 43);
  assert.equal(roundHalfUp(42.49), 42);
  assert.equal(roundHalfUp(57.142857), 57);
  assert.equal(half(13.25), '13,5');
  assert.equal(half(13.2), '13');
  assert.equal(half(13.75), '14');
  assert.equal(half(22.25), '22,5');
  assert.equal(one(1.25), '1,3');
  assert.equal(one(0.04), '0');
  assert.equal(dec(2.5), '2,5');
});

test('liste, büyük harf, tırnak', () => {
  assert.equal(andList([]), '');
  assert.equal(andList(['a']), 'a');
  assert.equal(andList(['a', 'b']), 'a ve b');
  assert.equal(andList(['a', 'b', 'c']), 'a, b ve c');
  assert.equal(cap('istanbul'), 'İstanbul');
  assert.equal(cap('ılık'), 'Ilık');
  assert.equal(cap(''), '');
  assert.equal(q('Ayırma'), '"Ayırma"');
});

test('gün bölümü (durumlar.md §9): sabah 05–11, öğle 11–16, akşam 16–21, gece 21–05', () => {
  assert.equal(partOfMinutes(0), 'gece');
  assert.equal(partOfMinutes(299), 'gece');
  assert.equal(partOfMinutes(300), 'sabah');
  assert.equal(partOfMinutes(659), 'sabah');
  assert.equal(partOfMinutes(660), 'öğle');
  assert.equal(partOfMinutes(959), 'öğle');
  assert.equal(partOfMinutes(960), 'akşam');
  assert.equal(partOfMinutes(1259), 'akşam');
  assert.equal(partOfMinutes(1260), 'gece');
});
