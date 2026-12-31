export type CardCategory = 'Occupation' | 'Minor Improvement';

export interface AgricolaCard {
  code: string;
  deck: 'A' | 'B' | 'C' | 'D';
  category: CardCategory;
  players?: string;
  nameEn: string;
  nameVi: string;
  costVi?: string;
  prerequisiteVi?: string;
  effectVi: string;
  effectEn: string;
  bonusPoints?: number;
}

/**
 * Bộ dữ liệu mẫu Agricola Revised Edition (Deck A) dùng để test POC.
 * Bao gồm đầy đủ 18 lá bài từ ảnh chụp thật + A014 (từ mockup) + A095 và một số lá tiêu biểu.
 */
export const AGRICOLA_CARDS: AgricolaCard[] = [
  {
    code: 'A014',
    deck: 'A',
    category: 'Minor Improvement',
    nameEn: "Carpenter's Hammer",
    nameVi: 'Búa Thợ Mộc',
    costVi: '1 Gỗ',
    effectEn:
      'Each time you build at least 2 wood, clay, or stone rooms at the same time, the total cost is reduced by 2 reed and 2 wood, 3 clay, or 4 stone respectively.',
    effectVi:
      'Mỗi lần bạn xây cùng lúc ít nhất 2 phòng gỗ (wood rooms), phòng gạch (clay rooms) hoặc phòng đá (stone rooms), tổng chi phí được giảm 2 sậy và tương ứng 2 gỗ, 3 gạch hoặc 4 đá.',
  },
  {
    code: 'A086',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Animal Tamer',
    nameVi: 'Người Thuần Hóa Thú',
    effectEn:
      'When you play this card, you immediately get your choice of 1 Wood or 1 Grain. Instead of just 1 Animal total, you can keep any 1 Animal in each Room of your House.',
    effectVi:
      'Khi đánh lá này, bạn nhận ngay 1 Gỗ hoặc 1 Lúa mì (tự chọn). Thay vì chỉ giữ tối đa 1 động vật trong cả nhà, bạn có thể nuôi 1 động vật bất kỳ trong mỗi phòng của ngôi nhà.',
  },
  {
    code: 'A087',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Conservator',
    nameVi: 'Người Bảo Tồn',
    effectEn:
      'You can renovate your Wooden House directly to Stone without renovating it to Clay first.',
    effectVi:
      'Bạn có thể nâng cấp trực tiếp Nhà Gỗ lên Nhà Đá mà không cần phải nâng cấp qua Nhà Gạch trước.',
  },
  {
    code: 'A090',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Plow Driver',
    nameVi: 'Người Cày Ruộng',
    effectEn:
      'Once you live in a Stone House, at the start of each Round, you can pay 1 Food to plow 1 Field.',
    effectVi:
      'Khi bạn đã sống trong Nhà Đá, vào đầu mỗi vòng chơi, bạn có thể trả 1 Thức ăn để cày thêm 1 mảnh Ruộng.',
  },
  {
    code: 'A092',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Adoptive Parents',
    nameVi: 'Cha Mẹ Nuôi',
    effectEn:
      'For 1 Food, you can take an action with Offspring in the same Round you get it. If you do, the Offspring does not count as Newborn.',
    effectVi:
      'Trả 1 Thức ăn để dùng thành viên mới sinh thực hiện hành động ngay trong vòng vừa sinh. Nếu làm vậy, thành viên đó không còn tính là Trẻ sơ sinh (tốn đủ 2 thức ăn khi Thu hoạch).',
  },
  {
    code: 'A093',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Bed Maker',
    nameVi: 'Thợ Đóng Giường',
    effectEn:
      'Each time you add Rooms to your House, you can also pay 1 Wood and 1 Grain to immediately get a Family Growth with Room Only action.',
    effectVi:
      'Mỗi lần bạn xây thêm phòng cho nhà, bạn có thể trả thêm 1 Gỗ và 1 Lúa mì để thực hiện ngay hành động Thêm Thành Viên (yêu cầu có phòng trống).',
  },
  {
    code: 'A094',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Lazy Sowman',
    nameVi: 'Người Gieo Hạt Lười Biếng',
    effectEn:
      'Each time you decline an unconditional Sow action on your Turn, you can immediately place another Person on an action space of your choice (even if it is occupied).',
    effectVi:
      'Mỗi lần bạn bỏ qua hành động Gieo Hạt không điều kiện trong lượt của mình, bạn có thể đặt ngay thêm 1 thành viên khác vào bất kỳ ô hành động nào (kể cả ô đã có người).',
  },
  {
    code: 'A095',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Hedge Keeper',
    nameVi: 'Người Giữ Hàng Rào',
    effectEn:
      'Each time you take a "Build Fences" action, you do not have to pay Wood for 3 of the fences you build.',
    effectVi:
      'Mỗi lần bạn thực hiện hành động "Xây Hàng Rào", bạn được miễn phí Gỗ cho 3 hàng rào trong số các hàng rào bạn xây.',
  },
  {
    code: 'A097',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Freshman',
    nameVi: 'Tân Binh',
    effectEn:
      'Each time you get a Bake Bread action, instead of taking the action, you can play an Occupation without paying an Occupation cost.',
    effectVi:
      'Mỗi lần bạn có hành động Nướng Bánh, thay vì nướng bánh, bạn có thể đánh 1 lá Nghề Nghiệp (Occupation) mà không cần trả chi phí.',
  },
  {
    code: 'A099',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Fellow Grazer',
    nameVi: 'Người Chăn Thả Chung',
    effectEn:
      'During scoring, you get 2 Bonus Points for each Pasture you have covering at least 3 Farmyard spaces.',
    effectVi:
      'Khi tính điểm cuối ván, bạn nhận 2 Điểm thưởng cho mỗi Đồng Cỏ (Pasture) có diện tích từ 3 ô trang trại trở lên.',
  },
  {
    code: 'A100',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Curator',
    nameVi: 'Người Quản Lý',
    effectEn:
      'In the Returning Home Phase of each Round, if you return at least 3 People from accumulation spaces, you can buy 1 Bonus Point for 1 Food.',
    effectVi:
      'Trong giai đoạn Trở Về Nhà của mỗi vòng, nếu bạn rút về ít nhất 3 thành viên từ các ô tích lũy tài nguyên, bạn có thể mua 1 Điểm thưởng với giá 1 Thức ăn.',
  },
  {
    code: 'A101',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Cookery Outfitter',
    nameVi: 'Thợ Sắm Dụng Cụ Bếp',
    effectEn:
      'During scoring, you get 1 Bonus Point for each Cooking Improvement you have.',
    effectVi:
      'Khi tính điểm cuối ván, bạn nhận 1 Điểm thưởng cho mỗi lá Cải Tiến Nấu Ăn (Lò sưởi / Bếp nấu) mà bạn đang sở hữu.',
  },
  {
    code: 'A102',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Grocer',
    nameVi: 'Người Bán Tạp Hóa',
    effectEn:
      'Pile (from bottom to top) 1 Vegetable, 1 Grain, 1 Clay, 1 Vegetable, 1 Stone, 1 Reed, 1 Grain, and 1 Wood on this card. At any time, you can buy the top Good for 1 Food.',
    effectVi:
      'Xếp chồng (từ dưới lên trên): 1 Rau củ, 1 Lúa mì, 1 Gạch, 1 Rau củ, 1 Đá, 1 Sậy, 1 Lúa mì và 1 Gỗ lên lá bài này. Bất kỳ lúc nào, bạn có thể mua tài nguyên nằm trên cùng với giá 1 Thức ăn.',
  },
  {
    code: 'A106',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Slurry Spreader',
    nameVi: 'Người Rải Phân',
    effectEn:
      'In the Field Phase of each Harvest, each time you take the last Grain/Vegetable from a Field, you also get 2 Food / 1 Food.',
    effectVi:
      'Trong giai đoạn Thu Hoạch Ruộng (Field Phase), mỗi lần bạn thu hoạch cây Lúa mì hoặc Rau củ cuối cùng trên một mảnh ruộng, bạn nhận thêm tương ứng 2 Thức ăn (Lúa mì) hoặc 1 Thức ăn (Rau củ).',
  },
  {
    code: 'A107',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Catcher',
    nameVi: 'Người Đón Đầu',
    effectEn:
      'Each time you place your 1st/2nd/3rd Person in a Round on a Building Resource accumulation space with exactly 5/4/3 Building Resources, you get 1 Food.',
    effectVi:
      'Mỗi lần bạn đặt thành viên thứ 1 / 2 / 3 trong vòng vào ô tích lũy Tài nguyên Xây dựng đang có chính xác 5 / 4 / 3 tài nguyên, bạn nhận ngay 1 Thức ăn.',
  },
  {
    code: 'A110',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Roughcaster',
    nameVi: 'Thợ Trát Tường',
    effectEn:
      'Each time you build at least 1 Clay Room or renovate your House from Clay to Stone, you also get 3 Food.',
    effectVi:
      'Mỗi lần bạn xây ít nhất 1 phòng Gạch hoặc nâng cấp nhà từ Gạch lên Đá, bạn nhận thêm 3 Thức ăn.',
  },
  {
    code: 'A115',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Chief Forester',
    nameVi: 'Kiểm Lâm Trưởng',
    effectEn:
      'Each time you use a Wood accumulation space, you also get a Sow action for exactly 1 Field.',
    effectVi:
      'Mỗi lần bạn sử dụng một ô tích lũy Gỗ, bạn được thực hiện thêm một hành động Gieo Hạt cho chính xác 1 mảnh Ruộng.',
  },
  {
    code: 'A117',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Wood Carrier',
    nameVi: 'Người Khuân Gỗ',
    effectEn:
      'When you play this card, you immediately get 1 Wood for each Improvement in front of you.',
    effectVi:
      'Khi đánh lá bài này, bạn nhận ngay 1 Gỗ cho mỗi lá Cải Tiến (Improvement) đang đặt trước mặt bạn.',
  },
  {
    code: 'A118',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Treegardener',
    nameVi: 'Người Trồng Cây',
    effectEn:
      'In the Field Phase of each Harvest, you get 1 Wood and you can buy up to 2 additional Wood for 1 Food each.',
    effectVi:
      'Trong giai đoạn Thu Hoạch Ruộng (Field Phase), bạn nhận 1 Gỗ và có thể mua thêm tối đa 2 Gỗ với giá 1 Thức ăn mỗi Gỗ.',
  },
  {
    code: 'A126',
    deck: 'A',
    category: 'Occupation',
    players: '1+',
    nameEn: 'Master Workman',
    nameVi: 'Thợ Cả',
    effectEn:
      'Each time before you use an action space card on Round spaces 1/2/3/4, you get 1 Wood/Clay/Reed/Stone.',
    effectVi:
      'Mỗi lần trước khi sử dụng thẻ ô hành động nằm ở các ô Vòng 1 / 2 / 3 / 4, bạn nhận ngay 1 Gỗ / Gạch / Sậy / Đá tương ứng.',
  },
  {
    code: 'A001',
    deck: 'A',
    category: 'Minor Improvement',
    nameEn: 'Corn Scoop',
    nameVi: 'Xẻng Xúc Ngũ Cốc',
    costVi: '1 Gỗ',
    effectEn:
      'Each time you use the "Grain Seeds" action space, you also get 1 additional Grain.',
    effectVi:
      'Mỗi lần bạn sử dụng ô hành động "Hạt giống Lúa mì" (Grain Seeds), bạn nhận thêm 1 Lúa mì.',
  },
  {
    code: 'A005',
    deck: 'A',
    category: 'Minor Improvement',
    nameEn: 'Pitchfork',
    nameVi: 'Chĩa Xúc Rơm',
    costVi: '1 Gỗ',
    effectEn:
      'Each time you use the "Grain Seeds" action space, if the "Farmland" action space is occupied, you also get 3 Food.',
    effectVi:
      'Mỗi lần bạn đi vào ô "Hạt giống Lúa mì", nếu ô "Cày Ruộng" (Farmland) đang có người đứng, bạn nhận thêm 3 Thức ăn.',
  },
  {
    code: 'A012',
    deck: 'A',
    category: 'Minor Improvement',
    nameEn: 'Butter Churn',
    nameVi: 'Thùng Đánh Bơ',
    costVi: '1 Gỗ',
    prerequisiteVi: 'Tối đa 3 lá Nghề nghiệp',
    bonusPoints: 1,
    effectEn:
      'In the Field Phase of each Harvest, you get 1 Food for every 3 Sheep and 1 Food for every 2 Cattle you have.',
    effectVi:
      'Trong giai đoạn Thu Hoạch Ruộng, bạn nhận 1 Thức ăn cho mỗi 3 con Cừu và 1 Thức ăn cho mỗi 2 con Bò mà bạn đang nuôi.',
  },
];

export const CARD_BY_CODE = new Map<string, AgricolaCard>(
  AGRICOLA_CARDS.map((card) => [card.code.toUpperCase(), card]),
);
