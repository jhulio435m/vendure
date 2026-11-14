import gql from 'graphql-tag';

export const shopApiExtensions = gql`
    input MubarakSellerAccountInput {
        firstName: String!
        lastName: String!
        emailAddress: String!
        password: String!
    }

    input RegisterSellerInput {
        shopName: String!
        gallerySlug: String!
        storeSlug: String!
        seller: MubarakSellerAccountInput!
    }

    extend type Mutation {
        registerNewSeller(input: RegisterSellerInput!): Channel
    }
`;
