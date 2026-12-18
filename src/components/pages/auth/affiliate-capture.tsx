"use client";

import {
  AFF_CODE_KEY,
  COOKIE_MAX_AGE,
  PARTNER_CODE_KEY,
  PARTNER_COOKIE_MAX_AGE,
} from "@/lib/config/constants";
import { setCookie } from "cookies-next/client";
import { useQueryState } from "nuqs";
import { useEffect } from "react";

export function AffiliateCapture() {
  const [affCode, setAffCode] = useQueryState(AFF_CODE_KEY);
  const [partnerCode, setPartnerCode] = useQueryState(PARTNER_CODE_KEY);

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
    void setPartnerCode(null);
  }, [partnerCode, setPartnerCode]);

  return null;
}
