import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

export class FrontendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const bucket = new s3.Bucket(this, 'EfsoraWebFrontend', {
      bucketName: 'efsora-web-frontend',
      
      // Website configuration
      websiteIndexDocument: 'index.html',
      
      // Encryption settings
      encryption: s3.BucketEncryption.S3_MANAGED,
      bucketKeyEnabled: true,
      
      // Object ownership
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      
      // Public access settings (all blocks disabled)
      blockPublicAccess: new s3.BlockPublicAccess({
        blockPublicAcls: false,
        blockPublicPolicy: false,
        ignorePublicAcls: false,
        restrictPublicBuckets: false,
      }),
      
      // Versioning is not enabled
      versioned: false,
      
      // Removal policy (adjust as needed)
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Output the website URL
    new cdk.CfnOutput(this, 'WebsiteURL', {
      value: bucket.bucketWebsiteUrl,
      description: 'Website URL for the S3 bucket',
    });

    // Output the bucket ARN
    new cdk.CfnOutput(this, 'BucketArn', {
      value: bucket.bucketArn,
      description: 'ARN of the S3 bucket',
    });
  }
}
