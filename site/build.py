import json,html
FAQ=[
("Where is Serious Straws?","Serious Straws is at 2B Iwa Street, Māpua 7005, in Nelson Tasman, New Zealand, a short walk from Māpua Wharf."),
("When is the hat shop open?","We're open Tuesday to Sunday, 9:30am to 4:30pm, and closed on Mondays. Hours can change over winter and public holidays, so call +64 21 687 553 if you're travelling a long way."),
("Does Serious Straws make its own hats?","Yes. We've made hats in Māpua since 1988, working in straw, raffia, paper and palm. We also stock imported hats we choose ourselves, plus silk scarves, bags and clothing."),
("Do you have hats for babies and children?","Yes. We carry hats for everyone from babies to adults, including baby sun bonnets and child-sized sun and winter hats."),
("Do you sell winter hats as well as sun hats?","Yes. Alongside our summer straw hats we stock warm winter hats and knits for adults and children."),
("What kind of hat is best for sun protection?","Choose a hat with a broad brim that shades your face, ears and neck, and pair it with sunscreen and sunglasses. We're happy to help you find one that fits well and stays on."),
("How do I work out my hat size?","Measure around your head with a soft tape, about a finger's width above your eyebrows and ears. Use the size guide on this page, or come in and try a few on."),
("Can shops and businesses buy your hats wholesale?","Yes. Serious Straws is a hat manufacturer and importer and can supply retailers and businesses around New Zealand, including bulk orders for staff or teams. Email hats@seriousstraws.co.nz."),
("Can I buy online?","We're setting up online ordering. In the meantime, call or email and we'll help you choose and arrange your hat."),
("What payment do you accept?","Cash, Visa and Mastercard."),
]
ld={"@context":"https://schema.org","@graph":[
 {"@type":["ClothingStore","LocalBusiness"],"@id":"https://seriousstraws.co.nz/#shop","name":"Serious Straws","alternateName":"Serious Straws Hat Shop",
  "description":"Family hat maker and importer in Māpua, Nelson Tasman, since 1988. Straw, raffia, paper and palm hats, imported hats, silk scarves, bags and clothing for babies to adults.",
  "url":"https://seriousstraws.co.nz/","image":"https://seriousstraws.co.nz/og.png","logo":"https://seriousstraws.co.nz/favicon.svg",
  "telephone":"+64 21 687 553","email":"hats@seriousstraws.co.nz","foundingDate":"1988","priceRange":"$$",
  "address":{"@type":"PostalAddress","streetAddress":"2B Iwa Street","addressLocality":"Māpua","addressRegion":"Tasman","postalCode":"7005","addressCountry":"NZ"},
  "geo":{"@type":"GeoCoordinates","latitude":-41.2561,"longitude":173.1007},
  "areaServed":["Māpua","Nelson","Tasman","New Zealand"],
  "openingHoursSpecification":[{"@type":"OpeningHoursSpecification","dayOfWeek":["Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],"opens":"09:30","closes":"16:30"}],
  "paymentAccepted":"Cash, Visa, Mastercard","currenciesAccepted":"NZD",
  "knowsAbout":["straw hats","raffia hats","sun hats","occasion hats","children's hats","hat sizing"],
  "sameAs":["https://www.facebook.com/seriousstrawshats/"]},
 {"@type":"WebSite","@id":"https://seriousstraws.co.nz/#site","url":"https://seriousstraws.co.nz/","name":"Serious Straws","inLanguage":"en-NZ","publisher":{"@id":"https://seriousstraws.co.nz/#shop"}},
 {"@type":"FAQPage","@id":"https://seriousstraws.co.nz/#faq","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in FAQ]}]}
t=open('site/template.html').read()
t=t.replace('__JSONLD__',json.dumps(ld,ensure_ascii=False).replace('</','<\\/'))
t=t.replace('__HERO__',open('site/hero.svg').read())
t=t.replace('__FAQ__',json.dumps([[html.escape(q),html.escape(a)] for q,a in FAQ],ensure_ascii=False))
open('public/index.html','w').write(t)
