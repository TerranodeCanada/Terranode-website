import {studies} from './service-studies.mjs';

// Service pages use the current public portfolio. A project slug without a shot
// selects the owner-approved cover, including future replacements.
const puffs = 'mr-puffs-london';
const warden = 'boston-pizza-warden';
const chick = 'chicknville-windsor';
const windsor = 'jimmy-johns';
const markham = 'markham-home-renovation';
const oshawa = 'oshawa-residential-study';
const pickering = 'pickering-basement';

export const labels = {
  [puffs]: 'Mr. Puffs', [warden]: 'Boston Pizza', [chick]: 'Chick’n Ville',
  [windsor]: 'Jimmy John’s', subway: 'Subway'
};

// The public gallery includes both photography and architectural renderings.
export const renderings = new Set(['room-082f7b9126ab', 'room-890195c36e87', 'room-ad796cc80864', 'room-185e266e36a8']);
export const overview = {
  id: 'services',
  hero: chick,
  title: 'Construction & Renovation Services in Ontario | Terranode',
  description: 'Explore Terranode’s restaurant builds, commercial fit-outs and home renovations in Ontario, from design and estimating to construction management.',
  social: 'Step inside Terranode’s Ontario projects',
  intro: 'We design and build restaurants, commercial interiors and homes across Ontario.'
};

export const services = [
  {
    id: 'restaurant-construction', anchor: 'hospitality', name: 'Restaurant construction',
    topics: ['commercial-kitchens','counters-and-millwork','dining-rooms'],
    menu: {photo:[chick,'cv-mural'], detail:'Kitchens, counters and dining rooms'},
    title: 'Restaurant Construction in Toronto & Across Ontario | Terranode',
    description: 'Planning a restaurant renovation or a new build-out? Explore kitchens, service counters and dining rooms in Toronto, Markham, London and Windsor.',
    social: 'Inside three Ontario restaurants, from the counter to the booth',
    heading: ['Restaurant', 'construction.'], hero: warden, preview: chick, previewShot:'dining-c-aisleview',
    card: [warden,'room-ac5fb1d278ab'], cardTitle: ['Room for', 'one more.'],
    cardText: 'Can someone slide into the booth while a server walks past? At Boston Pizza in Markham, the spacing between tables matters as much as the seats themselves.',
    intro: 'Terranode builds and renovates restaurants in Ontario. We plan commercial kitchens, counters and seating around the way guests order and staff serve.',
    cta: 'Plan a restaurant', lead: ['Before the', 'lunch rush.'],
    context: 'For a new restaurant or a renovation, start with the menu. The equipment you need to cook each dish tells us where the kitchen connections go and how much space is left for seating.',
    scope: [
      ['Commercial kitchens', 'We check the cooking line, prep stations and sinks against existing plumbing, electrical and HVAC connections. Moving a fryer can change where the exhaust hood needs to sit.'],
      ['Service counters and millwork', 'We check display cases, refrigeration and equipment clearances before the cabinetmaker cuts the counter. That leaves a place for every handoff, from ordering to pickup.'],
      ['Dining rooms and finishes', 'We lay out booths, banquettes and tables with room for chairs to pull out. Then we coordinate flooring, wall tile, lighting and washroom finishes.']
    ],
    examples: [[chick, null, 'Dinner by the Nashville mural', 'In Windsor, a red duct runs above the tables toward the front windows. Across the room, an orange counter wraps the open kitchen.'],
      [puffs, null, 'A counter that turns the corner', 'Three tiers of timber shelves round the end of the London dessert bar. The steel frame above follows the same curve.']],
    questions: [
      studies['restaurant-construction'].query,
      ['How much will a restaurant fit-out cost?', 'A former restaurant may already have useful kitchen connections. An empty retail unit can need new drainage, electrical work and ventilation. Send us photos of the existing services and your equipment list so we can separate what stays from what needs a price.'],
      ['Can we renovate part of a working restaurant?', 'Show us the areas guests and staff need to use every day. We’ll review access, deliveries and any work that interrupts kitchen services with you before deciding which phases need a closure.'],
      ['What should I bring to a site visit?', 'A menu, a rough seat count and the floor plan are a good start. Include your equipment dimensions and target opening date if you know them.']
    ],
    reading: ['restaurant-layout', 'A lunch rush on paper'],
    terms: 'restaurant renovation hospitality cafe café takeout QSR food service bar kitchen equipment HVAC exhaust hood booths seating joinery tile flooring plumbing electrical lighting ventilation contractor'
  },
  {
    id: 'commercial-interiors', anchor: 'commercial', name: 'Commercial & franchise interiors',
    topics: ['tenant-improvements','franchise-build-outs','retail-fixtures'],
    menu: {photo:[windsor,'room-5b20d6ec0045'], heading:'Commercial interiors', detail:'Retail fit-outs and leasehold improvements'},
    title: 'Ontario Commercial Fit-Outs & Leasehold Improvements | Terranode',
    description: 'Terranode coordinates commercial renovations, leasehold improvements and franchise build-outs in Ontario, from a site walk to counters, fixtures and finishes.',
    social: 'What happens when a franchise plan meets a new address?',
    heading: ['Commercial', 'interiors.'], hero: windsor, previewShot: 'room-093f33dd9d56',
    card: ['subway'], cardTitle: ['A familiar counter', 'in a new space.'],
    cardText: 'Customers know where to order before they see the menu. At Subway, a glass counter separates the prep line from a narrow aisle for guests.',
    intro: 'We fit out retail and franchise spaces across Ontario. Before you sign a lease, we can walk the unit and check how the layout fits the space.',
    cta: 'Discuss a fit-out', lead: ['Will the layout', 'fit the lease?'],
    context: 'Bring the landlord’s drawings and the brand package. We’ll compare them with what’s actually in the unit, then work out which leasehold improvements belong in your budget.',
    scope: [
      ['Tenant improvements', 'We check the storefront, entrances and service connections. We confirm what the landlord provides so you can budget for demolition, steel stud framing, drywall and finishes.'],
      ['Franchise build-outs', 'We fit the brand’s standard layout to this location. A change to the service line can affect menu boards, lighting and the route staff take to restock.'],
      ['Retail fixtures and finishes', 'We coordinate custom cabinetry, glass, flooring and signage with your suppliers. We check delivery access before large fixtures leave the shop.']
    ],
    examples: [['subway', null, 'Ordering in a narrow unit', 'The preparation counter keeps the sandwich line in view while leaving the frontage free for a row of tables.'],
      [puffs, 'room-c32ad8ea04c5', 'A retail unit becomes a dessert bar', 'A lit counter, timber shelving and the honeycomb motif give an existing London storefront a new identity.']],
    questions: [
      studies['commercial-interiors'].query,
      ['Can you compare two locations before I sign?', 'Yes. Send the listings, plans and photos of the entrances. We can flag differences in service locations, access and existing finishes that could change the cost of the build-out.'],
      ['Who orders the fixtures?', 'We list the fixtures your brand supplies and the items we need to source. We agree on who orders each item, who receives it and which trade installs it.'],
      ['What affects the opening date?', 'Landlord access, brand approvals and equipment deliveries can all change the order of work. Tell us about fixed dates and any orders already placed so we can build them into the schedule.']
    ],
    reading: ['franchise-site-walk', 'A franchise site walk'],
    terms: 'commercial contractor retail renovation leasehold improvements tenant fit out franchise shop office studio storefront demolition steel stud framing drywall partitions glass signage flooring millwork cabinets lighting',
    related: ['jay-etobicoke', 'jay-windsor', warden]
  },
  {
    id: 'preconstruction', anchor: 'planning', name: 'Design & preconstruction',
    topics: ['site-visits','construction-estimating','materials'],
    menu: {photo:['pita-pit-uxbridge','ux-joinery'], focus:[76,50], detail:'Layouts, budgets and materials'},
    title: 'Preconstruction & Cost Estimates in Ontario | Terranode',
    description: 'Plan an Ontario renovation or commercial build-out with Terranode. Review site conditions, floor plans, material choices and trade estimates before work starts.',
    social: 'What belongs in your construction estimate?',
    heading: ['Design &', 'preconstruction.'], hero: puffs, heroShot:'room-ef93ab8e99bf', previewShot:'room-ff3c4c5c49ee',
    card: [puffs,'room-c32ad8ea04c5'], cardTitle: ['Where should', 'the counter end?'],
    cardText: 'At Mr. Puffs in London, the rounded shelves and the ceiling above them share a curve. The steel framer and cabinetmaker need the same dimensions before either starts.',
    intro: 'We review plans, measure the site and prepare construction estimates for Ontario homes and businesses. Moving a counter on paper is a good place to start.',
    cta: 'Talk through a plan', lead: ['A price you', 'can compare.'],
    context: 'You can bring us a sketch or a full set of drawings. We’ll walk through the space with you and separate decisions you can make now from details that need another measurement or a supplier’s price.',
    scope: [
      ['Site visits and layout review', 'We check dimensions, door swings and existing services against the plan. We flag tight corners and missing details before they reach the trades.'],
      ['Construction estimating', 'We break the scope down by trade and identify allowances, exclusions and owner-supplied items. You can see whether two quotes cover the same work.'],
      ['Materials and sourcing', 'We compare finish samples, installation costs and lead times. A tile that costs less per square foot can take longer to lay if the pattern needs more cuts.']
    ],
    examples: [[chick, 'web-b10eef28e2b56ac12e7bf674','The kitchen pass', 'The position of the opening sets the height of the worktop and the reach between the kitchen and the counter in Windsor.'],
      [oshawa, 'room-09dab2ad99c8','Space around the island', 'In an Oshawa kitchen, the island sits between the cooking wall and the dining area. An open dishwasher needs its own share of that aisle.']],
    questions: [
      studies['preconstruction'].query,
      ['Do I need finished drawings for an estimate?', 'A sketch, room sizes and a few photos can start a budget conversation. We’ll tell you which dimensions, selections and trade quotes we still need to firm up the price.'],
      ['What is an allowance?', 'It’s a temporary amount for an item you haven’t chosen yet. If the quote includes a tile allowance, ask whether it covers just the tile or also preparation, installation and grout.'],
      ['Can you review a plan I already have?', 'Yes. Share the latest version and any supplier quotes. We’ll look for gaps between the drawings, the finishes you expect and the work each trade has included.']
    ],
    reading: ['comparing-estimates', 'How to compare construction estimates'],
    terms: 'design budget planning drawings preliminary price takeoff costing estimates quote tender materials sourcing layout finishes estimating construction plans blueprint cost',
    related: ['royal-rouge', 'jay-etobicoke']
  },
  {
    id: 'project-management', anchor: 'coordination', name: 'Project management',
    topics: ['trade-scheduling','procurement','site-coordination'],
    menu: {photo:[markham,'alai-align'], focus:[50,50], detail:'Scheduling, purchasing and site coordination'},
    title: 'Construction Project Management in Ontario | Terranode',
    description: 'Coordinate trades, purchasing, site access and installation with Terranode. See how construction scheduling works on Ontario renovations and restaurant builds.',
    social: 'Who needs to be on site before the stone arrives?',
    heading: ['Construction project', 'management.'], hero: markham, heroShot:'room-cd90b9555c2a', previewShot:'room-993434ffea65',
    card: [windsor,'room-dcbb0638a031'], cardTitle: ['Before', 'opening day.'],
    cardText: 'Will the refrigerator still fit through the room once the counter is in? We schedule equipment deliveries and cabinet installation together so both are ready for opening day.',
    intro: 'We coordinate trades, deliveries and changes on Ontario construction sites. The cabinets are in and the stone is on its way. Has anyone tested the lights behind it?',
    cta: 'Discuss a schedule', lead: ['Who goes', 'first?'],
    context: 'When do you need the space? That date gives us a starting point for your construction schedule. We work back through deliveries, trade visits and the decisions you need to make along the way.',
    scope: [
      ['Trade scheduling', 'We agree on the sequence with each trade. Before a wall closes, the plumber and electrician need access to the same open framing.'],
      ['Purchasing and delivery', 'We track supplier lead times against site access. If a delivery moves, we check what can go ahead and which installers need a new date.'],
      ['Site coordination and changes', 'If you change a sink, we check the cabinet, stone cutout and plumbing together. We explain the cost and timing before you decide.']
    ],
    examples: [[windsor, null, 'The first customers arrive', 'At Jimmy John’s in Windsor, the kitchen framing and plumbing had to fit beneath a continuous prep and pickup counter.'],
      [warden, null, 'A dining room refit', 'In Markham, the booth backs divide the tables. A refit means coordinating removal, upholstery and reassembly in the same space.']],
    questions: [
      studies['project-management'].query,
      ['Can you join a project after design has started?', 'Send us the current drawings, supplier orders and trade commitments. We’ll identify who owns each decision and what still needs a price or an installation date.'],
      ['What happens if a supplier is late?', 'We check the tasks that depend on that delivery, confirm the new date and look for other work the crew can complete. We’ll explain what it means for your opening or move-in date.'],
      ['How do I request a change on site?', 'Tell us what you’d like to change, where it is and when the decision is needed. We’ll check the affected orders and trades with you before work proceeds.']
    ],
    reading: ['franchise-site-walk', 'What to check on a first site walk'],
    terms: 'construction project management general contractor site supervision scheduling trade coordination procurement purchasing change orders installation delivery steel framing drywall millwork cabinetry stone electrical plumbing',
    related: ['jay-windsor', 'atithi', puffs]
  },
  {
    id: 'residential-renovations', anchor: 'residential', name: 'Residential renovations',
    topics: ['kitchen-renovations','basements-and-bathrooms','home-additions'],
    menu: {photo:['royal-rouge','rr-windows'], detail:'Kitchens, basements and additions'},
    title: 'Home Renovations, Kitchens & Basements in Ontario | Terranode',
    description: 'Explore kitchen, bathroom and basement renovations, home additions and custom finishes with Terranode. See residential work in Markham, Oshawa and Pickering.',
    social: 'Inside Ontario homes, from a backlit kitchen to a basement bath',
    heading: ['Home', 'renovations.'], hero: oshawa, heroShot:'room-378bf31c7cdb', previewShot: 'room-09dab2ad99c8',
    card: [oshawa], cardTitle: ['Coming', 'home.'],
    cardText: 'In this Oshawa home, the panelling follows the stairs up to the landing. Beside the window, a bench gives you a place to take off your shoes.',
    intro: 'We renovate kitchens, bathrooms and basements and build home additions across Ontario. Show us the corner that gets crowded and the one you’d never change.',
    cta: 'Plan a renovation', lead: ['The rooms you', 'live in.'],
    context: 'Tell us which rooms you need to keep using during the renovation. We can then plan deliveries, protection and trade access around your household.',
    scope: [
      ['Kitchen renovations', 'We place the appliances and check the space around the island before we order cabinetry. We coordinate countertops, backsplashes, outlets and lighting with those dimensions.'],
      ['Basements and bathrooms', 'We plan partitions, plumbing, bathroom tile and shower glass around the existing structure. We check how daylight reaches the rooms and where doors will swing.'],
      ['Additions and interior finishes', 'We look at where new framing meets the existing house. We coordinate stairs, trim, flooring and wall panelling so the rooms connect across that junction.']
    ],
    examples: [[markham, null, 'Stone with a second look', 'Three pendants light the Markham kitchen from above. A second source behind the stone brings out its grain.'],
      [pickering, 'glass', 'Light from the hall', 'Two sides of clear glass let light from the hall reach the back corner of this Pickering basement shower.']],
    questions: [
      studies['residential-renovations'].query,
      ['Can we stay home during construction?', 'That depends on access, dust and the rooms that will be out of use. Tell us if you have a second bathroom or somewhere else to cook. We’ll walk through what each phase would mean for you.'],
      ['What affects the cost of a kitchen renovation?', 'Moving plumbing, changing a wall or replacing cabinetry can affect several trades. Photos of the existing kitchen and your appliance sizes help us price those decisions separately.'],
      ['Where should we start with a home addition?', 'Send a view of the existing house, a sketch of the extra space you need and any drawings you have. We’ll look at access and the connection between the new and existing rooms.']
    ],
    reading: ['comparing-estimates', 'How to compare construction estimates'],
    terms: 'residential home house renovation remodel kitchen bathroom basement shower glass tile stairs cabinetry cabinets millwork countertops stone backsplash lighting carpentry flooring trim framing addition extension drywall painting contractor electrical plumbing',
    related: ['royal-rouge','residential-addition-and-basement']
  }
];
