import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as path from 'path';
import * as iam from 'aws-cdk-lib/aws-iam';
import { execSync } from 'child_process';
import { Construct } from 'constructs';

interface FrontendStackProps extends cdk.StackProps {
  readonly apiUrl: string;
}

export class FrontendStack extends cdk.Stack {

  public readonly bucketWebsiteUrl: String;
  
  constructor(scope: Construct, id: string, props?: FrontendStackProps) {
    super(scope, id, props);

    // 1. Initial Bucket Creation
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
      autoDeleteObjects: true
    });

    bucket.addToResourcePolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject'],
      resources: [bucket.arnForObjects('*')],
      principals: [new iam.AnyPrincipal()],
    }));


    // 2. Website Build
    const frontendPath = path.resolve(__dirname, '../submodules/efsora-frontend'); // Absolute path

    new s3deploy.BucketDeployment(this, 'DeployWebsite', {
      sources: [
        s3deploy.Source.asset(frontendPath, {
          bundling: {
            image: cdk.DockerImage.fromRegistry('node:20-slim'),
            local: {
              tryBundle(outputDir: string) {
                try {
                  console.log('--- Starting Frontend Build ---');
                  // 1. Run build in the absolute frontend path
                  execSync(`cd ${frontendPath} && pnpm install && pnpm build`, { stdio: 'inherit' });
              
                  // 2. Copy the contents of the 'dist' folder into the outputDir provided by CDK
                  // Note: Ensure your frontend build actually creates a 'dist' folder
                  execSync(`cp -r ${frontendPath}/dist/* ${outputDir}`, { stdio: 'inherit' });
              
                  console.log('--- Frontend Build Complete ---');
                  return true;
                } catch (e) {
                  console.error('Build failed:', e);
                  return false;
                }
              },
            },
          },
        }),

        s3deploy.Source.jsonData('config.json', {
          API_URL: `http://${props?.apiUrl}`
        })
      ],
      destinationBucket: bucket,
    });

    this.bucketWebsiteUrl = bucket.bucketWebsiteUrl;
    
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
