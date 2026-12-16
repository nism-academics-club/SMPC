export type Advisor = {
  name: string;
  photo: string;
  title: string;
  affiliation: string;
  focusAreas: string[];
  bio: string;
  links: { label: string; href: string }[];
};

// Faculty advisor to the SMPC. Bio compiled from NISM's official faculty page.
// Photo from the NISM faculty profile.
export const advisor: Advisor = {
  name: "Dr. Amol Agrawal",
  photo: "/members/amol-agrawal.jpeg",
  title: "Faculty Advisor, SMPC",
  affiliation: "Associate Professor of Economics, NISM",
  focusAreas: [
    "Monetary Policy",
    "Macroeconomics",
    "Financial Markets",
    "Banking History",
  ],
  bio:
    "Dr. Amol Agrawal is an Associate Professor at NISM and the faculty advisor to the Student Monetary Policy Committee. He holds a Ph.D. in Economics from IIM Bangalore and is a fellow of the International Visitors Leadership Program. His Ph.D. thesis on the history of banking in India's South Canara district (1906 to 1969) was published as a monograph by Manipal Universal Press in 2023. Before NISM, he taught at Ahmedabad University, IIM Amritsar and Meghnad Desai Academy of Economics, and spent nearly a decade as an economist in Mumbai's financial sector, covering monetary policy and macro data releases for the fixed-income, money and FX markets. He has written for the Financial Express, Mint, Business Standard and Moneycontrol for close to two decades. His blog Mostly Economics is one of the most-read economics blogs globally and is archived by the US Library of Congress.",
  links: [
    {
      label: "NISM faculty page",
      href: "https://www.nism.ac.in/our_team/dr-amol-agrawal/",
    },
    {
      label: "Mostly Economics blog",
      href: "https://mostlyeconomics.wordpress.com/",
    },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/amol-agrawal-014b957/",
    },
  ],
};
