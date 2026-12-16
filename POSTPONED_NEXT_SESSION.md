# Tiny Chef — Ertelenen Görsel Görevler & Tasarım Notları

> Tarih: 16 Aralık 2026
> Durum: 4 gün sonra devam edilmek üzere görsel işler ertelendi; kod taraflı tüm değişiklikler ve iyileştirmeler `main` dalına aktarıldı.

---

## 🎨 Ertelenen Görsel Maddeler (Sonraki Oturumda Yapılacak)

1. **Madde #17 — Şef Yardımcısı (Sous-Chef) Görsel Yenilemesi**
   - Mevcut `char_sous_chef.webp` ve `char_sous_chef_back.webp` görselleri Erkek Şef ile çok benzediği için Nano Banana stilinde (veya temiz pixel/illustrative çalışma ile) tamamen farklı bir tasarıma geçirilecek:
     - Yüksek kabarık aşçı şapkası yerine alçak fırıncı/kasket bere veya bandana,
     - Farklı saç rengi ve belirgin farklı renk ceket/önlük (örn. zeytin yeşili veya hardal detay),
     - Ön ve arka yürüme kareleri (`walk_a` / `walk_b`) eklenecek.

2. **Madde #19 — Kafe Giriş Kapısı Görsel Yenilemesi**
   - `src/rendering/IsoTileRenderer.ts` içindeki `drawLeftWallEntranceDoor` & `drawStyledDoorLeaf` metotları düz vektör görünümden Nano Banana 2.5D illüstratif bistro kapısına yükseltilecek:
     - Ahşap kasa + bölmeli cam kapı + pirinç detaylar,
     - Kapı açıldığında dış duvarın yanına yapışık düz dikdörtgen yerine içeri doğru perspektifli açılan gerçekçi kapı kanadı,
     - Duvar temasındaki diğer kapı modelleri ve üst tabela ile tam görsel uyum.

3. **Madde #8 & #4 — Görsel Cila ve Tarayıcı Kontrolü**
   - Yeni eklenen 8 parke/balıksırtı/taş zemin temasının (`ThemeRepository.ts` + `IsoTileRenderer.ts`) tarayıcıda canlı görüntüsü ve duvarlarla renk uyumu gözden geçirilecek (gerekirse yüksek kaliteli parke/balıksırtı mini önizlemeleri ve doku ince ayarı yapılacak).
   - 2x3 halıların ve mobilya kopyalama/renk değiştirme arayüzünün headless Chrome + manuel oyun içi görsel testi yapılacak.

---

## 🎮 İlerisi İçin Oyun Tasarımı Notu

- **Madde #15 — Şef vs. Garson İlerleme Kurgusu:**
  - Şimdilik `StaffModalPresenter` içinden **Şef Hızı** ve **Çoklu Tabak Tepsisi** yükseltmeleri kaldırıldı; garson temel yürüyüş hızı (`2.45 -> 2.05`) biraz dengelendi.
  - İlerleyen aşamalarda ana karakterimiz olan Şef'i garsonlardan anlamlı şekilde ayrıştıracak özel mekanikler (örneğin: Şef'e özel VIP sunum bonusu, şefin dokunuşuyla hızlanan pişirme veya doğrudan yemek ustalığı / kafe yöneticisi becerileri) üzerine tekrar düşünülecek.
