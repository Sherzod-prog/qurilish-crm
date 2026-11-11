import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
/** Avtorizatsiyasiz ochiq endpoint */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
