import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as path from 'path';
import { execSync } from 'child_process';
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

    // --- NEW: BUILD AND DEPLOY LOGIC ---
    new s3deploy.BucketDeployment(this, 'DeployWebsite', {
      sources: [
        s3deploy.Source.asset(path.join(__dirname, '../submodules/efsora-frontend'), {
          bundling: {
            image: cdk.DockerImage.fromRegistry('node:20-slim'),
            // This runs the build locally if pnpm is installed, 
            // otherwise it falls back to Docker.
            local: {
              tryBundle(outputDir: string) {
                try {
                  // 1. Install and Build
                  execSync('cd ../submodules/efsora-frontend && pnpm install && pnpm build', { stdio: 'inherit' });
                  // 2. Copy the dist folder to the CDK staging area
                  execSync(`cp -r ../submodules/efsora-frontend/dist/* ${outputDir}`, { stdio: 'inherit' });
                  return true;
                } catch (e) {
                  console.error('Local bundle failed, falling back to Docker', e);
                  return false;
                }
              },
            },
          },
        }),
      ],
      destinationBucket: bucket,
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
