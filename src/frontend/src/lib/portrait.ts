import avif320 from '@/assets/portrait-320.avif';
import webp320 from '@/assets/portrait-320.webp';
import avif480 from '@/assets/portrait-480.avif';
import webp480 from '@/assets/portrait-480.webp';
import avif780 from '@/assets/portrait-780.avif';
import webp780 from '@/assets/portrait-780.webp';

export const portraitAvif = `${avif320} 320w, ${avif480} 480w, ${avif780} 780w`;
export const portraitWebp = `${webp320} 320w, ${webp480} 480w, ${webp780} 780w`;

/** Width of the picture in the opening section. The preload in the head has to name the same one. */
export const heroPortraitSizes = '(min-width: 64rem) 21rem, (min-width: 40rem) 16rem, 14rem';
