// محافظات الكويت — كل مولد مربوط بمحافظة (المولدات القديمة كلها الفروانية)
export const GOVERNORATES = ['العاصمة', 'حولي', 'الفروانية', 'الأحمدي', 'الجهراء', 'مبارك الكبير'];
export const DEFAULT_GOVERNORATE = 'الفروانية';
export const govOf = (g) => g?.governorate || DEFAULT_GOVERNORATE;
