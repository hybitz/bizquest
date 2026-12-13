pipeline {
  agent none
  options {
    ansiColor('xterm')
  }
  environment {
    APP_NAME = 'bizquest'
    KANIKO_OPTIONS = "--cache=${CACHE} --cache-repo=${ECR}/${APP_NAME}/cache --compressed-caching=false --build-arg registry=${ECR}"
    MILESTONE = "v0.0.1"
  }
  stages {
    stage('build') {
      agent { kubernetes { inheritFrom 'kaniko' } }
      steps {
        container('kaniko') {
          sh '/kaniko/executor -f `pwd`/Dockerfile.base -c `pwd` -d=${ECR}/${APP_NAME}/base:latest ${KANIKO_OPTIONS}'
          sh '/kaniko/executor -f `pwd`/Dockerfile.test -c `pwd` -d=${ECR}/${APP_NAME}/test:latest ${KANIKO_OPTIONS}'
        }
      }
    }
    stage('unit') {
      agent {
        kubernetes {
          inheritFrom 'default'
          yaml """
apiVersion: v1
kind: Pod
spec:
  containers:
  - name: app
    image: ${ECR}/${APP_NAME}/test:latest
    imagePullPolicy: Always
    command:
    - cat
    tty: true
"""
        }
      }
      steps {
        container('app') {
          sh "cargo audit"
          sh "cargo test --release --locked"
        }
      }
    }
    stage('release') {
      agent { kubernetes { inheritFrom 'kaniko' } }
      environment {
        RELEASE_TAG = "${MILESTONE}-${BUILD_NUMBER}"
      }
      stages {
        stage('tagging') {
          steps {
            container('jnlp') {
              sshagent(credentials: [env.GITHUB_SSH_KEY]) {
                sh "git push origin HEAD:release"
                sh "git tag ${RELEASE_TAG}"
                sh "git push origin ${RELEASE_TAG}"
              }
            }
          }
        }
        stage('artifact') {
          steps {
            container('kaniko') {
              sh '/kaniko/executor -f `pwd`/Dockerfile.app -c `pwd` -d=${ECR}/${APP_NAME}/app:${RELEASE_TAG} ${KANIKO_OPTIONS}'
            }
          }
        }
      }
    }
  }
}
