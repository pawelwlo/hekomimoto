/**
 * Consent Mode defaults only — GTM container is injected after "Akceptuję"
 * via ConsentGatedTags so Ads/Analytics cannot run before consent.
 */
export function GoogleTagManagerConsentDefault() {
  const bootstrap = `
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
window.gtag=gtag;
gtag("consent","default",{
  ad_storage:"denied",
  ad_user_data:"denied",
  ad_personalization:"denied",
  analytics_storage:"denied",
  functionality_storage:"denied",
  personalization_storage:"denied",
  security_storage:"granted",
  wait_for_update:500
});
gtag("set","ads_data_redaction",true);
gtag("set","url_passthrough",true);
`.replace(/\n/g, "");

  return (
    <script
      id="gtm-consent-default"
      dangerouslySetInnerHTML={{ __html: bootstrap }}
    />
  );
}
