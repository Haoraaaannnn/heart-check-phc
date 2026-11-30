/**
 * @fileoverview Kiosk Root Entry Route.
 *
 * Redirects visitors arriving at `/kiosk` directly to the canonical
 * full-screen kiosk slideshow presentation screen.
 *
 * @module app/kiosk/page
 */

import { redirect } from 'next/navigation';
import { KIOSK_ROUTES } from '@/app/kiosk/constants/kioskNavigation';

/**
 * Root kiosk page redirect handler.
 */
export default function KioskRootPage() {
  redirect(KIOSK_ROUTES.SLIDESHOW);
}
