"use client";

import {
  AFF_CODE_KEY,
  COOKIE_MAX_AGE,
  PAID_CLICK_PARAMS,
  PARTNER_CODE_KEY,
  PARTNER_COOKIE_MAX_AGE,
  PARTNER_PAID_CLICK_KEY,
} from "@/lib/config/constants";
import { captureSignupOrigin } from "@/lib/utils/signup-origin";
import { setCookie } from "cookies-next/client";
import { useQueryState } from "nuqs";
import { useEffect } from "react";

export function AffiliateCapture() {
  const [affCode, setAffCode] = useQueryState(AFF_CODE_KEY);
  const [partnerCode, setPartnerCode] = useQueryState(PARTNER_CODE_KEY);

  // Before the effects below strip their codes from the address.
  useEffect(captureSignupOrigin, []);

  useEffect(() => {
    if (!affCode) return;
    setCookie(AFF_CODE_KEY, affCode, { maxAge: COOKIE_MAX_AGE });
    void setAffCode(null);
  }, [affCode, setAffCode]);

  useEffect(() => {
    if (!partnerCode) return;
    setCookie(PARTNER_CODE_KEY, partnerCode, {
      maxAge: PARTNER_COOKIE_MAX_AGE,
    });
    const params = new URLSearchParams(window.location.search);
    if (PAID_CLICK_PARAMS.some((name) => params.has(name)))
      setCookie(PARTNER_PAID_CLICK_KEY, "1", {
        maxAge: PARTNER_COOKIE_MAX_AGE,
      });
    void setPartnerCode(null);
  }, [partnerCode, setPartnerCode]);

  return null;
}
