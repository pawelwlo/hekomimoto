import { GTM_ID } from "@/lib/gtm";
import { COOKIE_CONSENT_KEY } from "@/lib/cookies";

/**
 * Standard GTM install (head script + body noscript) with Consent Mode defaults
 * so advertising/remarketing tags wait for cookie acceptance.
 */
export function GoogleTagManagerHead() {
  const bootstrap = `
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
window.gtag=gtag;
var __c=null;
try{__c=localStorage.getItem(${JSON.stringify(COOKIE_CONSENT_KEY)});}catch(e){}
var __g=__c==="accepted"?"granted":"denied";
gtag("consent","default",{
  ad_storage:__g,
  ad_user_data:__g,
  ad_personalization:__g,
  analytics_storage:__g,
  wait_for_update:500
});
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer',${JSON.stringify(GTM_ID)});
`.replace(/\n/g, "");

  return (
    <script
      id="gtm-bootstrap"
      dangerouslySetInnerHTML={{ __html: bootstrap }}
    />
  );
}

export function GoogleTagManagerNoscript() {
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
