import { siteConfig } from "@/content/site";

export function localBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "AutoRepair",
    name: siteConfig.name,
    legalName: siteConfig.legalName,
    image: `${siteConfig.url}/og-default.jpg`,
    url: siteConfig.url,
    telephone: siteConfig.phone,
    email: siteConfig.email,
    taxID: siteConfig.nip,
    identifier: [
      {
        "@type": "PropertyValue",
        name: "NIP",
        value: siteConfig.nip,
      },
      {
        "@type": "PropertyValue",
        name: "REGON",
        value: siteConfig.regon,
      },
    ],
    founder: {
      "@type": "Person",
      name: siteConfig.ownerName,
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: siteConfig.address.line1,
      postalCode: "60-689",
      addressLocality: "Poznań",
      addressCountry: "PL",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 52.458,
      longitude: 16.887,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "09:00",
        closes: "18:00",
      },
    ],
    priceRange: "$$",
    areaServed: {
      "@type": "City",
      name: "Poznań",
    },
  };
}
