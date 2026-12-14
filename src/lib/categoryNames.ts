// Nomes em português das categorias do Pluggy. A API só envia a categoria em inglês.
// Baseado na lista de categorias do Pluggy. Categoria desconhecida aparece como veio.
// Para trocar um nome, crie uma regra "Toda a categoria do banco" no app.
const PT: Record<string, string> = {
  // Receitas
  "Income": "Receitas",
  "Salary": "Salário",
  "Retirement": "Aposentadoria",
  "Entrepreneurial activities": "Atividades empresariais",
  "Government aid": "Auxílio do governo",
  "Non-recurring income": "Receita eventual",

  // Empréstimos e financiamentos
  "Loans and financing": "Empréstimos e financiamentos",
  "Loans": "Empréstimos",
  "Late payment and overdraft costs": "Juros de atraso e cheque especial",
  "Interests charged": "Juros cobrados",
  "Financing": "Financiamentos",
  "Real estate financing": "Financiamento imobiliário",
  "Vehicle financing": "Financiamento de veículo",
  "Student loan": "Crédito estudantil",

  // Investimentos
  "Investments": "Investimentos",
  "Automatic investment": "Investimento automático",
  "Fixed income": "Renda fixa",
  "Mutual funds": "Fundos de investimento",
  "Variable income": "Renda variável",
  "Margin": "Margem",
  "Proceeds interests and dividends": "Rendimentos e dividendos",
  "Pension": "Previdência",

  // Transferências
  "Same person transfer": "Transferência entre contas próprias",
  "Same person transfer - Cash": "Transferência entre contas próprias",
  "Same person transfer - PIX": "Transferência entre contas próprias",
  "Same person transfer - TED": "Transferência entre contas próprias",
  "Transfers": "Transferências",
  "Transfer - Bank Slip": "Boleto",
  "Transfer - Cash": "Dinheiro",
  "Transfer - Check": "Cheque",
  "Transfer - DOC": "DOC",
  "Transfer - Foreign Exchange": "Câmbio",
  "Transfer - Internal": "Transferência interna",
  "Transfer - PIX": "PIX",
  "Transfer - TED": "TED",
  "Third party transfers": "Transferência para terceiros",
  "Third party transfer - Debit Card": "Débito para terceiros",
  "Credit card payment": "Pagamento de fatura",

  // Obrigações
  "Legal obligations": "Obrigações legais",
  "Blocked balances": "Saldo bloqueado",
  "Alimony": "Pensão alimentícia",

  // Serviços
  "Services": "Serviços",
  "Telecommunications": "Telefonia",
  "Internet": "Internet",
  "Mobile": "Celular",
  "TV": "TV",

  // Educação
  "Education": "Educação",
  "Online Courses": "Cursos online",
  "Online courses": "Cursos online",
  "University": "Faculdade",
  "School": "Escola",
  "Kindergarten": "Creche",

  // Bem-estar e lazer
  "Wellness and fitness": "Bem-estar e atividade física",
  "Gyms and fitness centers": "Academia",
  "Sports practice": "Esportes",
  "Wellness": "Bem-estar",
  "Tickets": "Ingressos",
  "Stadiums and arenas": "Estádios e arenas",
  "Landmarks and museums": "Passeios e museus",
  "Cinema, theater and concerts": "Cinema, teatro e shows",
  "Leisure": "Lazer",

  // Compras
  "Shopping": "Compras",
  "Online shopping": "Compras online",
  "Electronics": "Eletrônicos",
  "Pet supplies and vet": "Pet e veterinário",
  "Clothing": "Roupas",
  "Kids and toys": "Infantil e brinquedos",
  "Bookstore": "Livraria",
  "Sports goods": "Artigos esportivos",
  "Office supplies": "Papelaria",
  "Cashback": "Cashback",

  // Serviços digitais
  "Digital services": "Serviços digitais",
  "Gaming": "Jogos",
  "Video streaming": "Streaming de vídeo",
  "Music streaming": "Streaming de música",

  // Alimentação
  "Groceries": "Mercado",
  "Food and drinks": "Alimentação",
  "Eating out": "Restaurantes",
  "Food delivery": "Delivery",

  // Viagens
  "Travel": "Viagens",
  "Airport and airlines": "Aéreo",
  "Accomodation": "Hospedagem",
  "Accommodation": "Hospedagem",
  "Mileage programs": "Programas de milhas",
  "Bus tickets": "Passagens de ônibus",

  // Doações e apostas
  "Donations": "Doações",
  "Gambling": "Apostas",
  "Lottery": "Loteria",
  "Online bet": "Apostas online",

  // Impostos e tarifas
  "Taxes": "Impostos",
  "Income taxes": "Imposto de renda",
  "Taxes on investments": "Impostos sobre investimentos",
  "Tax on financial operations": "IOF",
  "Bank fees": "Tarifas bancárias",
  "Account fees": "Tarifa de conta",
  "Wire transfer fees and ATM fees": "Tarifas de transferência e saque",
  "Credit card fees": "Tarifas do cartão",

  // Moradia
  "Housing": "Moradia",
  "Rent": "Aluguel",
  "Utilities": "Contas da casa",
  "Water": "Água",
  "Electricity": "Energia",
  "Gas": "Gás",
  "Houseware": "Casa e decoração",
  "Urban land and building tax": "IPTU",

  // Saúde
  "Healthcare": "Saúde",
  "Dentist": "Dentista",
  "Pharmacy": "Farmácia",
  "Optometry": "Ótica",
  "Hospital clinics and labs": "Hospitais, clínicas e exames",

  // Transporte
  "Transportation": "Transporte",
  "Taxi and ride-hailing": "Táxi e aplicativos",
  "Public transportation": "Transporte público",
  "Car rental": "Aluguel de carro",
  "Bicycle": "Bicicleta",
  "Automotive": "Automotivo",
  "Gas stations": "Combustível",
  "Parking": "Estacionamento",
  "Tolls and in vehicle payment": "Pedágio",
  "Vehicle ownership taxes and fees": "IPVA e licenciamento",
  "Vehicle maintenance": "Manutenção do veículo",
  "Traffic tickets": "Multas",

  // Seguros
  "Insurance": "Seguros",
  "Life insurance": "Seguro de vida",
  "Home insurance": "Seguro residencial",
  "Health insurance": "Plano de saúde",
  "Vehicle insurance": "Seguro do veículo",

  "Other": "Outros",
};

const BY_LOWER = new Map(Object.entries(PT).map(([en, pt]) => [en.toLowerCase(), pt]));

/** Nome em português da categoria do banco. Sem tradução conhecida, devolve como veio. */
export function translateCategory(category: string | null | undefined): string | null {
  if (!category) return null;
  return BY_LOWER.get(category.trim().toLowerCase()) ?? category;
}
